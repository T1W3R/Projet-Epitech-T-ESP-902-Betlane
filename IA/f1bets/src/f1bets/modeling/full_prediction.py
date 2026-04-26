"""
Assemblage des sorties complètes : probas, distribution de positions, scores reco, SHAP optionnel.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd
from joblib import load

from pathlib import Path

from f1bets.config import RANKING_DIR
from f1bets.modeling.common import align_X_to_model
from f1bets.modeling.evaluate import compute_shap_local
from f1bets.modeling.position_distribution import (
    batch_position_distributions,
    normalize_positive_vector,
    softmax_win_probabilities,
)
from f1bets.reco.hybrid import (
    compute_advanced_ev_scores,
    compute_hybrid_scores,
)
from f1bets.reco.popular import compute_basic_scores


def _driver_display_name(driver_id: str, registry: dict[str, Any]) -> str:
    d = registry.get(str(driver_id))
    if isinstance(d, dict) and d.get("name"):
        return str(d["name"])
    return str(driver_id)


def _predict_proba_pos(clf: Any, X: pd.DataFrame) -> np.ndarray:
    Xa = align_X_to_model(clf, X)
    proba = clf.predict_proba(Xa)
    if proba.shape[1] >= 2:
        return proba[:, 1]
    return proba[:, 0]


def predict_regression_position(model_pos: Any | None, X: pd.DataFrame) -> np.ndarray:
    """Régresseur simple ou bundle stacking {lgbm, xgb, meta}."""
    if model_pos is None:
        return np.zeros(len(X), dtype=float)
    try:
        if isinstance(model_pos, dict) and "meta" in model_pos and "lgbm" in model_pos:
            Xl = align_X_to_model(model_pos["lgbm"], X)
            Xx = align_X_to_model(model_pos["xgb"], X)
            z = np.column_stack(
                [
                    model_pos["lgbm"].predict(Xl),
                    model_pos["xgb"].predict(Xx),
                ]
            )
            return np.asarray(model_pos["meta"].predict(z), dtype=float)
        Xm = align_X_to_model(model_pos, X)
        return np.asarray(model_pos.predict(Xm), dtype=float)
    except Exception:
        return np.zeros(len(X), dtype=float)


def _expected_position(
    model_pos: Any | None, X: pd.DataFrame, fallback: np.ndarray
) -> np.ndarray:
    if model_pos is None:
        return fallback
    pred = predict_regression_position(model_pos, X)
    if pred.sum() == 0 and fallback.size:
        return fallback
    return pred


def compute_win_probability_vector(
    ranker: Any | None,
    X: pd.DataFrame,
    ranker_bundle: dict[str, Any] | None,
    p_podium: np.ndarray,
    pos_dist_list: list[dict[str, float]],
    *,
    normalize_marginal: bool = True,
    ranker_scores: np.ndarray | None = None,
) -> tuple[np.ndarray, str, float | None]:
    """
    Retourne (win_prob, method, win_temperature_utilisée).
    ``joint_softmax`` : somme = 1 sur la grille (ranker requis).
    ``normalized_p1`` / ``normalized_podium`` : heuristiques si pas de ranker.
    """
    n = len(p_podium)
    if ranker is not None and ranker_scores is not None:
        try:
            wt = 1.0
            if ranker_bundle is not None:
                wt = float(ranker_bundle.get("win_temperature", 1.0))
            w = softmax_win_probabilities(ranker_scores, wt)
            return w, "joint_softmax", wt
        except Exception:
            pass
    if ranker is not None and ranker_scores is None:
        try:
            Xr = align_X_to_model(ranker, X)
            scores = np.asarray(ranker.predict(Xr), dtype=float)
            wt = 1.0
            if ranker_bundle is not None:
                wt = float(ranker_bundle.get("win_temperature", 1.0))
            w = softmax_win_probabilities(scores, wt)
            return w, "joint_softmax", wt
        except Exception:
            pass
    p1 = np.array(
        [float(d.get("P1", 0.0))
         for d in pos_dist_list] if pos_dist_list else [],
        dtype=float,
    )
    if p1.size != n:
        p1 = np.zeros(n, dtype=float)
    if p1.sum() > 1e-12:
        w = normalize_positive_vector(p1) if normalize_marginal else p1
        return w, "normalized_p1", None
    w = normalize_positive_vector(np.asarray(p_podium, dtype=float))
    return w, "normalized_podium", None


def win_probs_for_dataframe(
    X: pd.DataFrame,
    p_podium: np.ndarray,
    p_top10: np.ndarray,
    ranker_bundle: dict[str, Any] | None,
    *,
    normalize_marginal: bool = True,
) -> tuple[np.ndarray, str]:
    """Infère les probabilités de victoire (pour endpoints légers type /predict/complete)."""
    n = len(X)
    ranker = ranker_bundle.get("model") if ranker_bundle else None
    temp = 2.5
    if ranker_bundle is not None:
        temp = float(ranker_bundle.get("temperature", 2.5))
    pos_dist_list: list[dict[str, float]] = []
    scores_arr: np.ndarray | None = None
    if ranker is not None:
        try:
            Xr = align_X_to_model(ranker, X)
            scores_arr = np.asarray(ranker.predict(Xr), dtype=float)
            pos_dist_list = batch_position_distributions(
                scores_arr,
                temperature=temp,
                p_podium=p_podium,
                p_top10=p_top10,
            )
        except Exception:
            scores_arr = None
            pos_dist_list = [{} for _ in range(n)]
    else:
        pos_dist_list = [{} for _ in range(n)]
    w, method, _ = compute_win_probability_vector(
        ranker,
        X,
        ranker_bundle,
        p_podium,
        pos_dist_list,
        normalize_marginal=normalize_marginal,
        ranker_scores=scores_arr,
    )
    return w, method


def build_full_prediction_bundle(
    sub: pd.DataFrame,
    X: pd.DataFrame,
    *,
    model_podium: Any,
    model_top10: Any,
    model_dnf: Any | None,
    model_position: Any | None,
    ranker_bundle: dict[str, Any] | None,
    driver_registry: dict[str, Any],
    sentiment_by_driver: dict[str, dict[str, Any]] | None = None,
    include_shap: bool = False,
    temperature: float | None = None,
    normalize_win_probabilities: bool = True,
) -> dict[str, Any]:
    """Construit le dict aligné sur RaceFullPrediction (sans validation Pydantic ici)."""
    n = len(sub)
    p_podium = _predict_proba_pos(model_podium, X)
    p_top10 = _predict_proba_pos(model_top10, X)
    if model_dnf is not None:
        p_dnf = _predict_proba_pos(model_dnf, X)
    else:
        p_dnf = np.zeros(n, dtype=float)

    ranker = None
    temp = 2.5
    if ranker_bundle is not None:
        ranker = ranker_bundle.get("model")
        temp = float(ranker_bundle.get("temperature", temperature or 2.5))
    if temperature is not None:
        temp = float(temperature)

    ranker_scores_arr: np.ndarray | None = None
    if ranker is not None:
        try:
            Xr = align_X_to_model(ranker, X)
            ranker_scores_arr = np.asarray(ranker.predict(Xr), dtype=float)
            pos_dist_list = batch_position_distributions(
                ranker_scores_arr,
                temperature=temp,
                p_podium=p_podium,
                p_top10=p_top10,
            )
        except Exception:
            ranker_scores_arr = None
            pos_dist_list = [{} for _ in range(n)]
    else:
        pos_dist_list = [{} for _ in range(n)]

    win_prob, win_method, win_temp_used = compute_win_probability_vector(
        ranker,
        X,
        ranker_bundle,
        p_podium,
        pos_dist_list,
        normalize_marginal=normalize_win_probabilities,
        ranker_scores=ranker_scores_arr,
    )

    fallback_rank = np.argsort(-p_podium).astype(float) + 1.0
    exp_pos = _expected_position(model_position, X, fallback_rank)

    basic_df = compute_basic_scores(sub, p_podium, p_top10, p_dnf=p_dnf)
    sent_arr = None
    if sentiment_by_driver:
        sent_list = []
        for did in sub["driver_id"].astype(str).values:
            info = sentiment_by_driver.get(did) or sentiment_by_driver.get(
                str(did), {}
            )
            sn = info.get("sentiment_score_normalized")
            if sn is None:
                sn = info.get("weighted_sentiment", 0.0)
            sent_list.append(float(sn))
        sent_arr = np.array(sent_list, dtype=float)
    hybrid_df = compute_hybrid_scores(
        sub, p_podium, p_top10, p_dnf=p_dnf, sentiment_scores=sent_arr
    )
    adv_df = compute_advanced_ev_scores(
        sub, pos_dist_list, p_dnf, lambda_risk=0.5)

    drivers: list[dict[str, Any]] = []
    driver_ids = sub["driver_id"].astype(str).to_numpy()
    for i in range(n):
        did = str(driver_ids[i])
        name = _driver_display_name(did, driver_registry)
        expl = None
        if include_shap and model_podium is not None:
            Xs = align_X_to_model(model_podium, X.iloc[[i]])
            expl = compute_shap_local(model_podium, Xs, top_k=3)
            expl = expl if expl else None

        sent_i = 0.0
        mom: str | None = None
        if sentiment_by_driver:
            inf = sentiment_by_driver.get(did, {})
            sent_i = float(
                inf.get("sentiment_score_normalized",
                        inf.get("weighted_sentiment", 0.0))
            )
            mom = inf.get("momentum")

        drivers.append(
            {
                "name": name,
                "driver_id": did,
                "win_prob": float(win_prob[i]),
                "podium_prob": float(p_podium[i]),
                "top10_prob": float(p_top10[i]),
                "dnf_prob": float(p_dnf[i]),
                "expected_position": float(exp_pos[i]),
                "position_distribution": pos_dist_list[i] if i < len(pos_dist_list) else {},
                "sentiment_score": sent_i,
                "sentiment_momentum": mom,
                "recommendation_scores": {
                    "basic": float(basic_df["score"].iloc[i]),
                    "hybrid": float(hybrid_df["score"].iloc[i]),
                    "advanced": float(adv_df["score"].iloc[i]),
                },
                "explanations": expl,
            }
        )

    return {
        "season": None,
        "round": None,
        "race_name": None,
        "drivers": drivers,
        "narrative": None,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "prediction_meta": {
            "win_prob_method": win_method,
            "win_temperature": win_temp_used,
            "distribution_temperature": temp,
        },
    }


def load_ranker_bundle(path: Path | None = None) -> dict[str, Any] | None:
    p = path if path is not None else RANKING_DIR / "lgbm_ranker.joblib"
    if not p.exists():
        return None
    return load(p)
