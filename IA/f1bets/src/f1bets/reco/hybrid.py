import pandas as pd
import numpy as np
from typing import Optional


def compute_hybrid_scores(sub: pd.DataFrame, p_podium: np.ndarray, p_top10: np.ndarray, w_podium: float = 0.6, w_top10: float = 0.4) -> pd.DataFrame:
    score = w_podium * p_podium + w_top10 * p_top10
    df = pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_podium": p_podium,
            "proba_top10": p_top10,
            "score": score,
        }
    )
    return df


def compute_advanced_hybrid_scores(
    sub: pd.DataFrame,
    p_podium: np.ndarray,
    p_top10: np.ndarray,
    narrative_scores: Optional[pd.DataFrame] = None,
    collaborative_scores: Optional[pd.DataFrame] = None,
    cluster_preferences: Optional[dict] = None
) -> pd.DataFrame:

    w_ai = 0.4
    w_narrative = 0.2
    w_collab = 0.3
    w_novelty = 0.1
    w_podium = 0.6
    w_top10 = 0.4

    score_ai = w_podium * p_podium + w_top10 * p_top10

    score_narrative = np.zeros(len(sub))
    if narrative_scores is not None and len(narrative_scores) > 0:
        score_narrative = narrative_scores.get(
            "narrative_score", score_narrative)
        score_narrative = (score_narrative - score_narrative.min()) / \
            (score_narrative.max() - score_narrative.min() + 1e-8)

    score_collab = np.zeros(len(sub))
    if collaborative_scores is not None and len(collaborative_scores) > 0:
        score_collab = collaborative_scores.get(
            "predicted_score", score_collab)
        score_collab = (score_collab - score_collab.min()) / \
            (score_collab.max() - score_collab.min() + 1e-8)

    score_novelty = np.random.uniform(0, 0.2, len(sub))
    if cluster_preferences:
        for idx, driver_id in enumerate(sub["driver_id"]):
            if driver_id in cluster_preferences.get("favorites", []):
                score_novelty[idx] = 0.05

    final_score = (
        w_ai * score_ai +
        w_narrative * score_narrative +
        w_collab * score_collab +
        w_novelty * score_novelty
    )

    df = pd.DataFrame({
        "driver_id": sub["driver_id"].astype(str).values,
        "proba_podium": p_podium,
        "proba_top10": p_top10,
        "score_ai": score_ai,
        "score_narrative": score_narrative,
        "score_collab": score_collab,
        "score_novelty": score_novelty,
        "score": final_score,
    })

    return df
