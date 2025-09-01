import pandas as pd
import numpy as np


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



