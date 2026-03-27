from __future__ import annotations

import logging

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request

from f1bets.api.dependencies import (
    TrainDF,
    collect_all_sentiments,
    load_features_for_gp,
)
from f1bets.api.schemas import (
    AdvancedSuggestRequest,
    BasicSuggestRequest,
    HybridSuggestRequest,
    SuggestItem,
    SuggestNarrativeRequest,
    SuggestNarrativeResponse,
    SuggestResponse,
)
from f1bets.data.features import build_future_features
from f1bets.modeling.common import align_X_to_model
from f1bets.modeling.position_distribution import batch_position_distributions
from f1bets.reco.hybrid import compute_advanced_hybrid_scores, compute_hybrid_scores
from f1bets.reco.popular import compute_basic_scores

logger = logging.getLogger(__name__)

router = APIRouter(tags=["suggest"])


def _proba_positive(clf, X: pd.DataFrame) -> np.ndarray:
    Xa = align_X_to_model(clf, X)
    p = clf.predict_proba(Xa)
    if p.shape[1] >= 2:
        return p[:, 1]
    return p[:, 0]


def _dnf_array(request: Request, X: pd.DataFrame, n: int) -> np.ndarray:
    m = getattr(request.app.state, "model_dnf", None)
    if m is None:
        return np.zeros(n, dtype=float)
    return _proba_positive(m, X)


def _sub_x_for_suggest(
    req_season: int,
    req_round: int,
    entries: list | None,  # list[FutureEntry] depuis les schémas requête
    train_df: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    if entries is not None and len(entries) > 0:
        return build_future_features(
            train_df,
            req_season,
            req_round,
            pd.DataFrame([e.model_dump() for e in entries]),
        )
    try:
        return load_features_for_gp(train_df, req_season, req_round)
    except HTTPException as e:
        if e.status_code == 404:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"GP futur introuvable. Pour les GP futurs (season={req_season}, "
                    f"round={req_round}), vous devez fournir le paramètre 'entries' "
                    "avec les données de qualification."
                ),
            ) from e
        raise


@router.post("/suggest/basic", response_model=SuggestResponse)
def suggest_basic(
    req: BasicSuggestRequest, request: Request, train_df: TrainDF
) -> SuggestResponse:
    sub, X = _sub_x_for_suggest(req.season, req.round, req.entries, train_df)

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=404, detail="Modèles ML non disponibles")

    p_podium = _proba_positive(request.app.state.model_podium, X)
    p_top10 = _proba_positive(request.app.state.model_top10, X)
    p_dnf = _dnf_array(request, X, len(sub))
    df = (
        compute_basic_scores(sub, p_podium, p_top10, p_dnf=p_dnf)
        .sort_values("score", ascending=False)
        .head(req.top_n)
    )
    items = [
        SuggestItem(
            driver_id=row.driver_id,
            score=float(row.score),
            proba_podium=float(row.proba_podium),
            proba_top10=float(row.proba_top10),
        )
        for row in df.itertuples(index=False)
    ]
    return SuggestResponse(items=items)


@router.post("/suggest/hybrid", response_model=SuggestResponse)
def suggest_hybrid(
    req: HybridSuggestRequest, request: Request, train_df: TrainDF
) -> SuggestResponse:
    sub, X = _sub_x_for_suggest(req.season, req.round, req.entries, train_df)

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=404, detail="Modèles ML non disponibles")

    p_podium = _proba_positive(request.app.state.model_podium, X)
    p_top10 = _proba_positive(request.app.state.model_top10, X)
    p_dnf = _dnf_array(request, X, len(sub))
    df = (
        compute_hybrid_scores(sub, p_podium, p_top10, p_dnf=p_dnf)
        .sort_values("score", ascending=False)
        .head(req.top_n)
    )
    items = [
        SuggestItem(
            driver_id=row.driver_id,
            score=float(row.score),
            proba_podium=float(row.proba_podium),
            proba_top10=float(row.proba_top10),
        )
        for row in df.itertuples(index=False)
    ]
    return SuggestResponse(items=items)


@router.post("/suggest/advanced", response_model=SuggestResponse)
def suggest_advanced(
    req: AdvancedSuggestRequest, request: Request, train_df: TrainDF
) -> SuggestResponse:
    sub, X = _sub_x_for_suggest(req.season, req.round, req.entries, train_df)

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(status_code=404, detail="Modèles ML non disponibles")
    p_podium = _proba_positive(request.app.state.model_podium, X)
    p_top10 = _proba_positive(request.app.state.model_top10, X)
    p_dnf = _dnf_array(request, X, len(sub))

    ranker_bundle = getattr(request.app.state, "ranker_bundle", None)
    if ranker_bundle and ranker_bundle.get("model") is not None:
        rk = ranker_bundle["model"]
        Xr = align_X_to_model(rk, X)
        scores = rk.predict(Xr)
        temp = float(ranker_bundle.get("temperature", 2.5))
        position_distributions = batch_position_distributions(
            np.asarray(scores, dtype=float),
            temperature=temp,
            p_podium=p_podium,
            p_top10=p_top10,
        )
    else:
        position_distributions = None

    narrative_scores = None
    collaborative_scores = None
    narrative_text = None

    try:
        if request.app.state.narrative_generator is not None:
            base_df = compute_hybrid_scores(
                sub, p_podium, p_top10, p_dnf=p_dnf
            ).sort_values("score", ascending=False)
            top_driver_ids = base_df["driver_id"].head(3).tolist()
            driver_registry = request.app.state.driver_registry or {}

            driver_info = []
            for driver_id in top_driver_ids:
                driver_id_str = str(driver_id)
                if driver_id_str in driver_registry:
                    d = driver_registry[driver_id_str]
                    driver_info.append(f"{d['name']} ({d['team']})")
                else:
                    driver_info.append(f"Pilote {driver_id}")

            favorites_text = ", ".join(driver_info)
            circuit_name = (
                req.race_name
                if req.race_name
                else f"Grand Prix Round {req.round}"
            )
            narrative_text = request.app.state.narrative_generator.generate_narrative(
                f"{circuit_name} - {req.season}. Favoris: {favorites_text}"
            )
        if request.app.state.sentiment_analyzer is not None:
            scores_ns: list[float] = []
            reg = request.app.state.driver_registry or {}
            for did in sub["driver_id"].astype(str).values:
                name = str(did)
                if str(did) in reg and isinstance(reg[str(did)], dict):
                    name = reg[str(did)].get("name", name)
                agg = request.app.state.sentiment_analyzer.analyze_driver_sentiment(
                    name, [name, f"{name} F1 Grand Prix"]
                )
                scores_ns.append(
                    float(agg.get("sentiment_score_normalized", 0.0))
                )
            narrative_scores = pd.DataFrame(
                {
                    "driver_id": sub["driver_id"].astype(str).values,
                    "narrative_score": np.array(scores_ns, dtype=float),
                }
            )
    except Exception as e:
        logger.warning("Signaux suggest/advanced ignorés: %s", e)

    sent_norm = None
    if narrative_scores is not None and "narrative_score" in narrative_scores.columns:
        sent_norm = narrative_scores["narrative_score"].to_numpy(dtype=float)

    df = (
        compute_advanced_hybrid_scores(
            sub,
            p_podium,
            p_top10,
            p_dnf=p_dnf,
            position_distributions=position_distributions,
            narrative_scores=narrative_scores,
            collaborative_scores=collaborative_scores,
            sentiment_norm=sent_norm,
        )
        .sort_values("score", ascending=False)
        .head(req.top_n)
    )

    items = []
    for row in df.itertuples(index=False):
        d_str = str(row.driver_id)
        d_code = None
        d_name = None
        if d_str in request.app.state.driver_registry:
            d_code = request.app.state.driver_registry[d_str]["code"]
            d_name = request.app.state.driver_registry[d_str]["name"]

        items.append(
            SuggestItem(
                driver_id=d_str,
                score=float(row.score),
                proba_podium=float(row.proba_podium),
                proba_top10=float(row.proba_top10),
                driver_code=d_code,
                driver_name=d_name,
            )
        )
    return SuggestResponse(items=items, narrative=narrative_text)


@router.post(
    "/suggest/narrative",
    response_model=SuggestNarrativeResponse,
    tags=["AI Narrative"],
    summary="Get an intelligent suggestion combining stats and sentiment",
)
def suggest_narrative(
    req: SuggestNarrativeRequest, request: Request
) -> SuggestNarrativeResponse:
    """Conseil de pari combinant stats ML et sentiment public."""
    driver_name = req.driver_name

    sentiment_score = 0.5
    sentiment_label = "neutral"

    try:
        if request.app.state.sentiment_analyzer is not None:
            texts: list[str] = []
            if collect_all_sentiments is not None:
                collected = collect_all_sentiments(
                    driver_name, reddit_limit=10
                )
                texts = [item["text"] for item in collected]

            if texts:
                sentiment_data = (
                    request.app.state.sentiment_analyzer.analyze_driver_sentiment(
                        driver_name, texts
                    )
                )
                sentiment_score = float(
                    sentiment_data.get(
                        "sentiment_score_normalized",
                        sentiment_data["average_score"],
                    )
                )
                sentiment_label = sentiment_data["overall_label"]
    except Exception as e:
        logger.warning("Sentiment narratif échoué: %s", e)

    stats_ctx = ""
    if req.proba_podium is not None:
        stats_ctx += f"Probabilité de podium : {req.proba_podium * 100:.1f}%. "
    if req.proba_top10 is not None:
        stats_ctx += f"Probabilité Top 10 : {req.proba_top10 * 100:.1f}%. "

    context = f"""
    Pilote: {driver_name}
    Contexte: GP saison {req.season} manche {req.round}.
    Statistiques ML: {stats_ctx if stats_ctx else "Non fournies."}
    Sentiment public actuel: {sentiment_label} (score: {sentiment_score:.2f}/1.0).
    """

    commentary = "Commentaire non disponible."
    if request.app.state.narrative_generator is not None:
        try:
            prompt = (
                f"Génère un court conseil de pari de 2 phrases pour {driver_name}. "
                f"Explique si c'est un bon pari ou s'il y a un risque en combinant "
                f"les Stats ML et le Sentiment public : {context}"
            )
            commentary = request.app.state.narrative_generator.generate_narrative(
                prompt
            )
        except Exception as e:
            logger.warning("Génération narratif suggest/narrative: %s", e)
            commentary = (
                f"Analyse non disponible (Erreur LLM). Stats: {stats_ctx} "
                f"Sentiment: {sentiment_label}."
            )
    else:
        commentary = (
            f"Ollama non disponible. Modèle suggère: {stats_ctx} "
            f"Le sentiment public est: {sentiment_label}."
        )

    return SuggestNarrativeResponse(
        driver_name=driver_name,
        commentary=commentary,
        sentiment_score=sentiment_score,
        sentiment_label=sentiment_label,
    )
