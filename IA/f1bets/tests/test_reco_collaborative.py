"""Tests pour f1bets.reco.collaborative."""

from f1bets.reco.collaborative import (
    build_user_item_matrix,
    get_top_recommendations,
    predict_driver_score,
    train_collaborative_model,
)
import pandas as pd
import pytest

pytest.importorskip("surprise")


def test_build_user_item_matrix() -> None:
    bets = pd.DataFrame(
        {
            "user_id": ["u1", "u1", "u2"],
            "driver_id": ["d1", "d2", "d1"],
            "bet_outcome": [1, 1, 0],
            "result_points": [5.0, 3.0, 0.0],
        }
    )
    mat, stats = build_user_item_matrix(bets)
    assert len(mat) >= 1
    assert "driver_id" in stats.columns or len(stats.columns) > 0


def test_train_and_predict_driver_score() -> None:
    bets = pd.DataFrame(
        {
            "user_id": ["u1"] * 20 + ["u2"] * 20,
            "driver_id": ([f"d{i % 5}" for i in range(20)] * 2),
            "result_points": (list(range(20)) + list(range(20, 40))),
        }
    )
    model = train_collaborative_model(bets, n_factors=5)
    s = predict_driver_score(model, "u1", "d0")
    assert isinstance(s, float)


def test_get_top_recommendations_order() -> None:
    bets = pd.DataFrame(
        {
            "user_id": ["u1"] * 15,
            "driver_id": [f"d{i % 5}" for i in range(15)],
            "result_points": [float(i % 10) for i in range(15)],
        }
    )
    model = train_collaborative_model(bets, n_factors=3)
    out = get_top_recommendations(
        model, "u1", ["d0", "d1", "d2", "d3"], top_n=2)
    assert len(out) <= 2
    assert list(out.columns) == ["driver_id", "predicted_score"]
