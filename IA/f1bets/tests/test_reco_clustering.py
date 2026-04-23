"""Tests pour f1bets.reco.clustering."""

import numpy as np
import pandas as pd

from f1bets.reco.clustering import (
    cluster_users,
    get_user_cluster,
    recommend_by_cluster,
)


def test_cluster_users_returns_labels() -> None:
    df = pd.DataFrame(
        {
            "user_id": [f"u{i}" for i in range(10)],
            "avg_podium_bet": np.random.rand(10),
            "avg_top10_bet": np.random.rand(10),
            "risk_tolerance": np.random.rand(10),
        }
    )
    labels = cluster_users(df, n_clusters=3)
    assert len(labels) == 10
    assert set(np.unique(labels)).issubset(set(range(3)))


def test_cluster_users_no_features() -> None:
    df = pd.DataFrame({"user_id": ["a", "b"]})
    labels = cluster_users(df, n_clusters=2)
    assert (labels == 0).all()


def test_get_user_cluster_unknown_returns_zero() -> None:
    df = pd.DataFrame(
        {
            "user_id": ["a"],
            "f1": [1.0],
        }
    )
    centers = np.array([[1.0], [0.0]])
    assert get_user_cluster("missing", df, centers) == 0


def test_get_user_cluster_nearest() -> None:
    df = pd.DataFrame(
        {
            "user_id": ["a", "b"],
            "f1": [1.0, 0.0],
        }
    )
    centers = np.array([[1.0], [0.0]])
    assert get_user_cluster("a", df, centers) == 0
    assert get_user_cluster("b", df, centers) == 1


def test_recommend_by_cluster() -> None:
    prefs = {0: ["d1", "d2"], 1: ["d3"]}
    assert recommend_by_cluster(0, prefs) == ["d1", "d2"]
    assert recommend_by_cluster(2, prefs) == []
