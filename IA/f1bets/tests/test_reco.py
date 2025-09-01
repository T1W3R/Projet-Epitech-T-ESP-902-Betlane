import numpy as np
import pandas as pd

from f1bets.reco.popular import compute_basic_scores
from f1bets.reco.hybrid import compute_hybrid_scores


def _sample_sub():
    return pd.DataFrame({
        "driver_id": ["44", "1", "16"],
        "season": [2022, 2022, 2022],
        "round": [1, 1, 1],
    })


def test_compute_basic_scores_shapes_and_values():
    sub = _sample_sub()
    p_podium = np.array([0.8, 0.2, 0.5])
    p_top10 = np.array([0.9, 0.3, 0.6])
    df = compute_basic_scores(sub, p_podium, p_top10)
    assert list(df.columns) == ["driver_id",
                                "proba_podium", "proba_top10", "score"]
    assert len(df) == 3
    assert np.allclose(df["score"].values, 0.5 * p_podium + 0.5 * p_top10)


def test_compute_hybrid_scores_weights():
    sub = _sample_sub()
    p_podium = np.array([0.8, 0.2, 0.5])
    p_top10 = np.array([0.9, 0.3, 0.6])
    df = compute_hybrid_scores(
        sub, p_podium, p_top10, w_podium=0.6, w_top10=0.4)
    assert len(df) == 3
    expected = 0.6 * p_podium + 0.4 * p_top10
    assert np.allclose(df["score"].values, expected)



