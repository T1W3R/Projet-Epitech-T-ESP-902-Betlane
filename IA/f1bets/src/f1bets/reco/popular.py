import numpy as np
import pandas as pd


def compute_basic_scores(
    sub: pd.DataFrame,
    p_podium: np.ndarray,
    p_top10: np.ndarray,
    p_dnf: np.ndarray | None = None,
    w_dnf: float = 0.3,
) -> pd.DataFrame:
    """
    Score BASIC : pondération podium / top10 avec pénalité DNF.
    """
    n = len(sub)
    if p_dnf is None:
        p_dnf = np.zeros(n, dtype=float)
    p_dnf = np.asarray(p_dnf, dtype=float)
    score = 0.5 * p_podium + 0.5 * p_top10 - w_dnf * p_dnf
    return pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_podium": p_podium,
            "proba_top10": p_top10,
            "proba_dnf": p_dnf,
            "score": score,
        }
    )
