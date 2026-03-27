from __future__ import annotations

import numpy as np
import pandas as pd

from f1bets.constants import F1_POSITION_POINTS


def compute_hybrid_scores(
    sub: pd.DataFrame,
    p_podium: np.ndarray,
    p_top10: np.ndarray,
    p_dnf: np.ndarray | None = None,
    sentiment_scores: np.ndarray | None = None,
    w_podium: float = 0.45,
    w_top10: float = 0.35,
    w_dnf: float = 0.15,
    w_sentiment: float = 0.15,
) -> pd.DataFrame:
    """
    HYBRID : probabilités + pénalité DNF + sentiment normalisé [-1, 1] -> [0, 1].
    """
    n = len(sub)
    if p_dnf is None:
        p_dnf = np.zeros(n, dtype=float)
    p_dnf = np.asarray(p_dnf, dtype=float)
    if sentiment_scores is None:
        sent = np.zeros(n, dtype=float)
    else:
        sent = (np.asarray(sentiment_scores, dtype=float) + 1.0) / 2.0
        sent = np.clip(sent, 0.0, 1.0)

    score = (
        w_podium * p_podium
        + w_top10 * p_top10
        - w_dnf * p_dnf
        + w_sentiment * sent
    )
    return pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_podium": p_podium,
            "proba_top10": p_top10,
            "proba_dnf": p_dnf,
            "score": score,
        }
    )


def expected_points_from_distribution(dist: dict[str, float]) -> float:
    s = 0.0
    for i in range(20):
        key = f"P{i + 1}"
        s += float(dist.get(key, 0.0)) * float(F1_POSITION_POINTS[i])
    return s


def compute_advanced_ev_scores(
    sub: pd.DataFrame,
    position_distributions: list[dict[str, float]],
    p_dnf: np.ndarray,
    lambda_risk: float = 0.5,
) -> pd.DataFrame:
    """
    ADVANCED : espérance de points (système F1) ajustée du risque DNF.
    score = E[points] - lambda * P(DNF) * E[points]
    """
    n = len(sub)
    p_dnf = np.asarray(p_dnf, dtype=float)
    scores = []
    evs = []
    for i in range(n):
        dist = position_distributions[i] if i < len(position_distributions) else {}
        ev = expected_points_from_distribution(dist)
        evs.append(ev)
        risk = p_dnf[i] * ev
        scores.append(ev - lambda_risk * risk)
    return pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_dnf": p_dnf,
            "expected_points": evs,
            "score": scores,
        }
    )


def compute_advanced_hybrid_scores(
    sub: pd.DataFrame,
    p_podium: np.ndarray,
    p_top10: np.ndarray,
    p_dnf: np.ndarray | None = None,
    position_distributions: list[dict[str, float]] | None = None,
    narrative_scores: pd.DataFrame | None = None,
    collaborative_scores: pd.DataFrame | None = None,
    sentiment_norm: np.ndarray | None = None,
    w_ai: float = 0.45,
    w_ev: float = 0.35,
    w_narrative: float = 0.1,
    w_collab: float = 0.1,
    lambda_risk: float = 0.5,
) -> pd.DataFrame:
    """
    Combine score probabiliste (hybrid), EV (advanced), signaux narratif / collab (optionnels).
    Plus de bruit aléatoire : les scores manquants sont traités comme 0.
    """
    n = len(sub)
    if p_dnf is None:
        p_dnf = np.zeros(n, dtype=float)
    p_dnf = np.asarray(p_dnf, dtype=float)

    hybrid = compute_hybrid_scores(
        sub, p_podium, p_top10, p_dnf=p_dnf, sentiment_scores=sentiment_norm
    )
    score_ai = hybrid["score"].to_numpy()

    if position_distributions is None:
        position_distributions = [{} for _ in range(n)]
    ev_df = compute_advanced_ev_scores(
        sub, position_distributions, p_dnf, lambda_risk=lambda_risk
    )
    score_ev = ev_df["score"].to_numpy()
    # normaliser EV sur [0,1] pour mélange
    ev_min, ev_max = score_ev.min(), score_ev.max()
    if ev_max - ev_min > 1e-9:
        score_ev_n = (score_ev - ev_min) / (ev_max - ev_min)
    else:
        score_ev_n = np.ones(n, dtype=float) * 0.5

    ai_min, ai_max = score_ai.min(), score_ai.max()
    if ai_max - ai_min > 1e-9:
        score_ai_n = (score_ai - ai_min) / (ai_max - ai_min)
    else:
        score_ai_n = np.ones(n, dtype=float) * 0.5

    score_narrative = np.zeros(n, dtype=float)
    if narrative_scores is not None and len(narrative_scores) > 0 and "narrative_score" in narrative_scores.columns:
        raw = narrative_scores["narrative_score"].to_numpy(dtype=float)
        if raw.size == n:
            lo, hi = raw.min(), raw.max()
            score_narrative = (raw - lo) / (hi - lo + 1e-8) if hi > lo else raw * 0.0

    score_collab = np.zeros(n, dtype=float)
    if collaborative_scores is not None and len(collaborative_scores) > 0 and "predicted_score" in collaborative_scores.columns:
        raw = collaborative_scores["predicted_score"].to_numpy(dtype=float)
        if raw.size == n:
            lo, hi = raw.min(), raw.max()
            score_collab = (raw - lo) / (hi - lo + 1e-8) if hi > lo else raw * 0.0

    w_sum = w_ai + w_ev + w_narrative + w_collab
    if w_sum < 1e-9:
        w_sum = 1.0
    final_score = (
        w_ai * score_ai_n
        + w_ev * score_ev_n
        + w_narrative * score_narrative
        + w_collab * score_collab
    ) / w_sum

    return pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_podium": p_podium,
            "proba_top10": p_top10,
            "proba_dnf": p_dnf,
            "score_ai_norm": score_ai_n,
            "score_ev_norm": score_ev_n,
            "score_narrative": score_narrative,
            "score_collab": score_collab,
            "score": final_score,
        }
    )
