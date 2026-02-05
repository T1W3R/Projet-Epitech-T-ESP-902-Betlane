import pandas as pd
import numpy as np


def compute_basic_scores(sub: pd.DataFrame, p_podium: np.ndarray, p_top10: np.ndarray) -> pd.DataFrame:
    score = 0.5 * p_podium + 0.5 * p_top10
    df = pd.DataFrame(
        {
            "driver_id": sub["driver_id"].astype(str).values,
            "proba_podium": p_podium,
            "proba_top10": p_top10,
            "score": score,
        }
    )
    return df



