from __future__ import annotations

import logging

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request

from f1bets.api.dependencies import TrainDF, collect_all_sentiments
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
from f1bets.modeling.predict_next_race_infer import (
    _ensure_stacked_proba_pickle_aliases,
    build_sub_X_like_predict_next_race,
    infer_podium_top10_rank_like_script,
    load_lgbm_cal_pair,
    resolve_driver_row_index,
)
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


def _suggest_ml_classifiers(request: Request, *, force_lgbm: bool):
    """Comme predict_next_race.py : lgbm_cal si features « future », sinon modèles API."""
    st = request.app.state
    if not force_lgbm:
        return st.model_podium, st.model_top10
    if getattr(st, "_suggest_lgbm_podium", None) is None:
        _ensure_stacked_proba_pickle_aliases()
        st._suggest_lgbm_podium = load_lgbm_cal_pair("podium")
        st._suggest_lgbm_top10 = load_lgbm_cal_pair("top10")
    return st._suggest_lgbm_podium, st._suggest_lgbm_top10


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
) -> tuple[pd.DataFrame, pd.DataFrame, str]:
    """
    Retourne (sub, X, feature_source).

    - Si ``entries`` est fourni : grille explicite (build_future_features), source
      ``future (Jolpica)`` — à utiliser seulement pour une grille complète et des
      ``driver_id`` alignés sur train.parquet (slugs), pas 3 codes seuls.
    - Sinon : même logique que ``predict_next_race.py`` (parquet → Jolpica + repli).
    """
    if entries is not None and len(entries) > 0:
        n = len(entries)
        if n < 12:
            logger.warning(
                "suggest: seulement %s entrées fournies pour season=%s round=%s — "
                "préférez omettre ``entries`` pour reconstruire la grille comme "
                "predict_next_race.py (évite des probas aberrantes).",
                n,
                req_season,
                req_round,
            )
        sub, X = build_future_features(
            train_df,
            req_season,
            req_round,
            pd.DataFrame([e.model_dump() for e in entries]),
        )
        return sub, X, "future (Jolpica)"
    try:
        sub, X, source = build_sub_X_like_predict_next_race(
            train_df,
            req_season,
            req_round,
            entries=None,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return sub, X, source


@router.post("/suggest/basic", response_model=SuggestResponse)
def suggest_basic(
    req: BasicSuggestRequest, request: Request, train_df: TrainDF
) -> SuggestResponse:
    sub, X, feature_source = _sub_x_for_suggest(
        req.season, req.round, req.entries, train_df
    )
    force_lgbm = feature_source == "future (Jolpica)"

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(
            status_code=503, detail="Modèles ML non disponibles")

    try:
        clf_p, clf_t = _suggest_ml_classifiers(request, force_lgbm=force_lgbm)
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    p_podium = _proba_positive(clf_p, X)
    p_top10 = _proba_positive(clf_t, X)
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
    sub, X, feature_source = _sub_x_for_suggest(
        req.season, req.round, req.entries, train_df
    )
    force_lgbm = feature_source == "future (Jolpica)"

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(
            status_code=503, detail="Modèles ML non disponibles")

    try:
        clf_p, clf_t = _suggest_ml_classifiers(request, force_lgbm=force_lgbm)
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    p_podium = _proba_positive(clf_p, X)
    p_top10 = _proba_positive(clf_t, X)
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
    sub, X, feature_source = _sub_x_for_suggest(
        req.season, req.round, req.entries, train_df
    )
    force_lgbm = feature_source == "future (Jolpica)"

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(
            status_code=503, detail="Modèles ML non disponibles")
    try:
        clf_p, clf_t = _suggest_ml_classifiers(request, force_lgbm=force_lgbm)
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    p_podium = _proba_positive(clf_p, X)
    p_top10 = _proba_positive(clf_t, X)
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

    df_scored = compute_advanced_hybrid_scores(
        sub,
        p_podium,
        p_top10,
        p_dnf=p_dnf,
        position_distributions=position_distributions,
        narrative_scores=narrative_scores,
        collaborative_scores=collaborative_scores,
        sentiment_norm=sent_norm,
    ).sort_values("score", ascending=False)
    df = df_scored.head(req.top_n)

    if request.app.state.narrative_generator is not None:
        try:
            top_driver_ids = df_scored["driver_id"].head(3).tolist()
            driver_registry = request.app.state.driver_registry or {}
            driver_info: list[str] = []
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
        except Exception as e:
            logger.warning("Narratif suggest/advanced: %s", e)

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
    req: SuggestNarrativeRequest, request: Request, train_df: TrainDF
) -> SuggestNarrativeResponse:
    """Conseil de pari : probas ML alignées sur scripts/predict_next_race.py + sentiment."""
    driver_name = req.driver_name

    if request.app.state.model_podium is None or request.app.state.model_top10 is None:
        raise HTTPException(
            status_code=503, detail="Modèles ML podium/top10 non disponibles"
        )

    entries_payload = (
        [e.model_dump() for e in req.entries] if req.entries else None
    )
    try:
        sub, X, feature_source = build_sub_X_like_predict_next_race(
            train_df,
            req.season,
            req.round,
            entries=entries_payload,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e

    force_lgbm = feature_source == "future (Jolpica)"
    try:
        clf_podium, clf_top10 = _suggest_ml_classifiers(
            request, force_lgbm=force_lgbm
        )
    except FileNotFoundError as e:
        raise HTTPException(
            status_code=503,
            detail=f"Modèles lgbm_cal requis pour GP futur : {e}",
        ) from e

    ranker_bundle = getattr(request.app.state, "ranker_bundle", None)
    p_podium, p_top10, pred_rank = infer_podium_top10_rank_like_script(
        sub,
        X,
        clf_podium=clf_podium,
        clf_top10=clf_top10,
        ranker_bundle=ranker_bundle,
        blend_ranker_with_podium=(feature_source == "future (Jolpica)"),
    )

    registry = getattr(request.app.state, "driver_registry", {}) or {}
    row_i = resolve_driver_row_index(sub, driver_name, registry)
    if row_i is None:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Pilote non reconnu pour ce GP : {driver_name!r}. "
                "Utilisez un nom, un code (ex. VER) ou le driver_id du parquet."
            ),
        )

    did = str(sub["driver_id"].astype(str).iloc[row_i])
    ml_p_podium = float(p_podium[row_i])
    ml_p_top10 = float(p_top10[row_i])
    ml_rank = int(pred_rank[row_i])
    display_name = driver_name
    reg = registry.get(did)
    if isinstance(reg, dict) and reg.get("name"):
        display_name = str(reg["name"])

    models_note = (
        "lgbm_cal.joblib (comme --round futur dans predict_next_race.py)"
        if force_lgbm
        else "classifieurs chargés au démarrage API (stacking puis lgbm)"
    )

    sentiment_score = 0.5
    sentiment_label = "neutral"

    try:
        if request.app.state.sentiment_analyzer is not None:
            texts: list[str] = []
            if collect_all_sentiments is not None:
                collected = collect_all_sentiments(
                    display_name, reddit_limit=10
                )
                texts = [item["text"] for item in collected]

            if texts:
                sentiment_data = (
                    request.app.state.sentiment_analyzer.analyze_driver_sentiment(
                        display_name, texts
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

    stats_ctx = (
        f"Probabilité de podium (predict_next_race) : {ml_p_podium * 100:.1f}%. "
        f"Probabilité Top 10 : {ml_p_top10 * 100:.1f}%. "
        f"Rang prédit (ranker) : {ml_rank}. "
    )

    context = f"""
    Pilote: {display_name} (driver_id={did})
    Contexte: GP saison {req.season} manche {req.round} (features: {feature_source}).
    Statistiques ML: {stats_ctx}
    Sentiment public actuel: {sentiment_label} (score: {sentiment_score:.2f}/1.0).
    """

    commentary = "Commentaire non disponible."
    if request.app.state.narrative_generator is not None:
        try:
            prompt = (
                f"Génère un court conseil de pari de 2 phrases pour {display_name}. "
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
            f"Narratif indisponible. {stats_ctx} "
            f"Sentiment public: {sentiment_label}."
        )

    return SuggestNarrativeResponse(
        driver_name=driver_name,
        commentary=commentary,
        sentiment_score=sentiment_score,
        sentiment_label=sentiment_label,
        driver_id=did,
        ml_proba_podium=ml_p_podium,
        ml_proba_top10=ml_p_top10,
        ml_predicted_rank=ml_rank,
        feature_source=feature_source,
        ml_models_note=models_note,
    )
