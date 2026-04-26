from __future__ import annotations

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request

from f1bets.api.dependencies import TrainDF, load_features_for_gp
from f1bets.api.schemas import (
    AutoPredictRequest,
    CompletePredictResponse,
    DNFPredictResponse,
    DriverFullPrediction,
    DriverProba,
    FullPredictRequest,
    FuturePredictRequest,
    FuturePredictResponse,
    NarrativeRequest,
    NarrativeResponse,
    PositionPredictResponse,
    PredictionMeta,
    PredictRequest,
    PredictResponse,
    RaceFullPrediction,
    RaceStrategyInsight,
    RecommendationScores,
    StrategyDriverRef,
)
from f1bets.data.features import build_future_features
from f1bets.modeling.common import align_X_to_model
from f1bets.modeling.full_prediction import (
    build_full_prediction_bundle,
    predict_regression_position,
    win_probs_for_dataframe,
)
from f1bets.modeling.race_strategy import build_race_strategy_block

router = APIRouter(tags=["predict"])


def _proba_positive_col(clf, X: pd.DataFrame) -> np.ndarray:
    Xa = align_X_to_model(clf, X)
    p = clf.predict_proba(Xa)
    return p[:, 1] if p.shape[1] > 1 else p[:, 0]


@router.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest, request: Request, train_df: TrainDF) -> PredictResponse:
    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=503, detail="Modèles non disponibles")

    sub, X = load_features_for_gp(train_df, req.season, req.round)

    p_podium = _proba_positive_col(request.app.state.model_podium, X)
    p_top10 = _proba_positive_col(request.app.state.model_top10, X)

    out = [
        DriverProba(
            driver_id=str(d),
            proba_podium=float(p),
            proba_top10=float(t),
        )
        for d, p, t in zip(sub["driver_id"].values, p_podium, p_top10)
    ]
    return PredictResponse(items=out)


@router.post("/predict/future", response_model=FuturePredictResponse)
def predict_future(
    req: FuturePredictRequest, request: Request, train_df: TrainDF
) -> FuturePredictResponse:
    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=503, detail="Modèles non disponibles")
    entries_df = pd.DataFrame([e.model_dump() for e in req.entries])
    sub, X = build_future_features(train_df, req.season, req.round, entries_df)
    p_podium = _proba_positive_col(request.app.state.model_podium, X)
    p_top10 = _proba_positive_col(request.app.state.model_top10, X)
    out = [
        DriverProba(
            driver_id=str(d),
            proba_podium=float(a),
            proba_top10=float(b),
        )
        for d, a, b in zip(sub["driver_id"].astype(str).values, p_podium, p_top10)
    ]
    return FuturePredictResponse(items=out)


@router.post("/predict/position")
def predict_position(
    req: PredictRequest, request: Request, train_df: TrainDF
) -> dict:
    if request.app.state.model_position is None:
        raise HTTPException(
            status_code=404, detail="Modèle de position non disponible"
        )
    sub, X = load_features_for_gp(train_df, req.season, req.round)
    positions = predict_regression_position(request.app.state.model_position, X)
    return {
        "items": [
            PositionPredictResponse(
                driver_id=str(d),
                predicted_position=float(p),
            )
            for d, p in zip(sub["driver_id"].astype(str).values, positions)
        ]
    }


@router.post("/predict/dnf")
def predict_dnf(req: PredictRequest, request: Request, train_df: TrainDF) -> dict:
    if request.app.state.model_dnf is None:
        raise HTTPException(status_code=404, detail="Modèle DNF non disponible")
    sub, X = load_features_for_gp(train_df, req.season, req.round)
    probas = _proba_positive_col(request.app.state.model_dnf, X)
    return {
        "items": [
            DNFPredictResponse(driver_id=str(d), proba_dnf=float(p))
            for d, p in zip(sub["driver_id"].astype(str).values, probas)
        ]
    }


@router.post("/predict/complete")
def predict_complete(
    req: PredictRequest, request: Request, train_df: TrainDF
) -> dict:
    sub, X = load_features_for_gp(train_df, req.season, req.round)
    p_podium = _proba_positive_col(request.app.state.model_podium, X)
    p_top10 = _proba_positive_col(request.app.state.model_top10, X)

    if request.app.state.model_dnf is not None:
        p_dnf = _proba_positive_col(request.app.state.model_dnf, X)
    else:
        p_dnf = [0.0] * len(sub)

    pred_position = None
    if request.app.state.model_position is not None:
        pred_position = predict_regression_position(request.app.state.model_position, X)

    ranker_bundle = getattr(request.app.state, "ranker_bundle", None)
    win_prob, _ = win_probs_for_dataframe(
        X,
        p_podium,
        p_top10,
        ranker_bundle,
        normalize_marginal=True,
    )

    return {
        "items": [
            CompletePredictResponse(
                driver_id=str(d),
                predicted_position=float(p) if pred_position is not None else None,
                proba_podium=float(a),
                proba_top10=float(b),
                proba_dnf=float(c),
                win_prob=float(w),
            )
            for d, a, b, c, p, w in zip(
                sub["driver_id"].astype(str).values,
                p_podium,
                p_top10,
                p_dnf,
                pred_position if pred_position is not None else [None] * len(sub),
                win_prob,
            )
        ]
    }


@router.post("/predict/auto", response_model=FuturePredictResponse)
def predict_auto(
    req: AutoPredictRequest, request: Request, train_df: TrainDF
) -> FuturePredictResponse:
    try:
        if request.app.state.model_podium is None or request.app.state.model_top10 is None:
            raise HTTPException(status_code=503, detail="Modèles non disponibles")
        if req.entries is None or len(req.entries) == 0:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Les entries sont requises. Fournissez les positions de "
                    "qualification manuellement."
                ),
            )

        entries_df = pd.DataFrame([e.model_dump() for e in req.entries])

        sub, X = build_future_features(
            train_df, req.season, req.round, entries_df
        )

        p_podium = _proba_positive_col(request.app.state.model_podium, X)
        p_top10 = _proba_positive_col(request.app.state.model_top10, X)

        out = [
            DriverProba(
                driver_id=str(d),
                proba_podium=float(p),
                proba_top10=float(t),
            )
            for d, p, t in zip(sub["driver_id"].astype(str).values, p_podium, p_top10)
        ]
        return FuturePredictResponse(items=out)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post("/predict/full", response_model=RaceFullPrediction)
def predict_full(
    req: FullPredictRequest, request: Request, train_df: TrainDF
) -> RaceFullPrediction:
    """Prédiction unifiée : probas, distribution de positions, scores reco, sentiment optionnel."""
    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=503, detail="Modèles podium/top10 non disponibles")

    if req.entries is not None and len(req.entries) > 0:
        entries_df = pd.DataFrame([e.model_dump() for e in req.entries])
        sub, X = build_future_features(train_df, req.season, req.round, entries_df)
    else:
        sub, X = load_features_for_gp(train_df, req.season, req.round)

    sentiment_by_driver: dict | None = None
    if request.app.state.sentiment_analyzer is not None:
        sentiment_by_driver = {}
        for did in sub["driver_id"].astype(str).unique():
            name = None
            reg = getattr(request.app.state, "driver_registry", {}) or {}
            dinfo = reg.get(str(did))
            if isinstance(dinfo, dict):
                name = dinfo.get("name") or str(did)
            else:
                name = str(did)
            try:
                agg = request.app.state.sentiment_analyzer.analyze_driver_sentiment(
                    name, [name, f"{name} F1"]
                )
                mom = request.app.state.sentiment_analyzer.detect_momentum(
                    name,
                    [],
                )
                sentiment_by_driver[str(did)] = {
                    "sentiment_score_normalized": agg.get(
                        "sentiment_score_normalized", 0.0
                    ),
                    "momentum": mom.get("momentum"),
                }
            except Exception:
                sentiment_by_driver[str(did)] = {
                    "sentiment_score_normalized": 0.0,
                    "momentum": None,
                }

    bundle = build_full_prediction_bundle(
        sub,
        X,
        model_podium=request.app.state.model_podium,
        model_top10=request.app.state.model_top10,
        model_dnf=getattr(request.app.state, "model_dnf", None),
        model_position=getattr(request.app.state, "model_position", None),
        ranker_bundle=getattr(request.app.state, "ranker_bundle", None),
        driver_registry=getattr(request.app.state, "driver_registry", {}) or {},
        sentiment_by_driver=sentiment_by_driver,
        include_shap=req.include_shap,
        normalize_win_probabilities=req.normalize_win_probabilities,
    )
    bundle["season"] = req.season
    bundle["round"] = req.round
    bundle["race_name"] = req.race_name

    narrative = None
    if req.include_narrative and request.app.state.narrative_generator is not None:
        try:
            if hasattr(request.app.state.narrative_generator, "generate_race_brief"):
                narrative = request.app.state.narrative_generator.generate_race_brief(
                    bundle
                )
            else:
                top = sorted(
                    bundle["drivers"], key=lambda d: -d.get("win_prob", 0.0)
                )[:3]
                ctx = f"GP {req.season} R{req.round}. Top: {[d['name'] for d in top]}."
                narrative = request.app.state.narrative_generator.generate_narrative(
                    ctx
                )
        except Exception:
            narrative = None
    bundle["narrative"] = narrative

    drivers_out = [
        DriverFullPrediction(
            name=d["name"],
            driver_id=d["driver_id"],
            win_prob=d["win_prob"],
            podium_prob=d["podium_prob"],
            top10_prob=d["top10_prob"],
            dnf_prob=d["dnf_prob"],
            expected_position=d["expected_position"],
            position_distribution=d.get("position_distribution") or {},
            sentiment_score=d["sentiment_score"],
            sentiment_momentum=d.get("sentiment_momentum"),
            recommendation_scores=RecommendationScores(**d["recommendation_scores"]),
            explanations=d.get("explanations"),
        )
        for d in bundle["drivers"]
    ]

    meta_raw = bundle.get("prediction_meta") or {}
    prediction_meta = PredictionMeta(
        win_prob_method=str(meta_raw.get("win_prob_method", "")),
        win_temperature=meta_raw.get("win_temperature"),
        distribution_temperature=meta_raw.get("distribution_temperature"),
    )

    strategy_out = None
    if req.include_strategy:
        strat = build_race_strategy_block(
            bundle["drivers"],
            sub=sub.drop(columns=["_idx"], errors="ignore")
            if "_idx" in sub.columns
            else sub,
            top_n=5,
        )
        strategy_out = RaceStrategyInsight(
            top_favorites=[StrategyDriverRef(**x) for x in strat["top_favorites"]],
            outsiders=[StrategyDriverRef(**x) for x in strat["outsiders"]],
            dnf_risk=[StrategyDriverRef(**x) for x in strat["dnf_risk"]],
            value_hints=[StrategyDriverRef(**x) for x in strat["value_hints"]],
        )

    return RaceFullPrediction(
        season=req.season,
        round=req.round,
        race_name=req.race_name,
        drivers=drivers_out,
        narrative=bundle.get("narrative"),
        generated_at=bundle["generated_at"],
        prediction_meta=prediction_meta,
        strategy=strategy_out,
    )


@router.post("/predict/narrative", response_model=NarrativeResponse)
def predict_narrative(req: NarrativeRequest, request: Request) -> NarrativeResponse:
    if request.app.state.narrative_generator is None:
        raise HTTPException(
            status_code=404, detail="Narrative generator not available"
        )

    try:
        narrative = request.app.state.narrative_generator.generate_narrative(
            req.context
        )
        return NarrativeResponse(narrative=narrative)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
