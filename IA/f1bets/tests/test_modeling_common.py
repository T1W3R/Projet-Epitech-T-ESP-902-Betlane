"""Tests pour f1bets.modeling.common."""

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import LogisticRegression

from f1bets.constants import FEATURE_COLUMNS
from f1bets.modeling.common import (
    align_X_to_model,
    apply_sample_limit,
    build_features,
    get_target,
    n_features_in_model,
)


def test_build_features_adds_missing_columns() -> None:
    df = pd.DataFrame({"grid": [1], "qual_pos": [2]})
    X = build_features(df)
    assert list(X.columns) == list(FEATURE_COLUMNS)
    assert len(X) == 1


def test_n_features_in_model_sklearn() -> None:
    X = pd.DataFrame({"a": [0.0, 1.0], "b": [1.0, 0.0]})
    y = np.array([0, 1])
    m = LogisticRegression()
    m.fit(X, y)
    assert n_features_in_model(m) == 2


def test_n_features_in_model_none() -> None:
    assert n_features_in_model(None) is None


def test_align_X_same_width() -> None:
    X = pd.DataFrame({"a": [0.0, 1.0], "b": [1.0, 0.0]})
    m = LogisticRegression(max_iter=200)
    m.fit(X, [0, 1])
    out = align_X_to_model(m, X)
    assert out.shape == X.shape


def test_align_X_truncates_when_wider() -> None:
    X = pd.DataFrame({f"c{i}": [0.0, 1.0] for i in range(5)})
    m = LogisticRegression(max_iter=200)
    m.fit(X.iloc[:, :2], [0, 1])
    out = align_X_to_model(m, X)
    assert out.shape[1] == 2


def test_align_X_pads_when_narrower() -> None:
    X = pd.DataFrame({"grid": [1.0]})
    m = LogisticRegression(max_iter=200)
    full = build_features(pd.DataFrame({"grid": [1, 2], "qual_pos": [1, 2]}))
    m.fit(full, [0, 1])
    n = n_features_in_model(m)
    assert n is not None
    out = align_X_to_model(m, X)
    assert out.shape[1] == n


def test_get_target_podium() -> None:
    df = pd.DataFrame({"target_podium": [1, 0], "target_top10": [1, 1]})
    y = get_target(df, "podium")
    assert y.tolist() == [1, 0]


def test_get_target_top10() -> None:
    df = pd.DataFrame({"target_podium": [0, 0], "target_top10": [1, 0]})
    y = get_target(df, "top10")
    assert y.tolist() == [1, 0]


def test_get_target_dnf_default_zero() -> None:
    df = pd.DataFrame({"target_podium": [0, 0], "target_top10": [1, 1]})
    y = get_target(df, "dnf")
    assert (y == 0).all()


def test_get_target_unknown_raises() -> None:
    df = pd.DataFrame({"target_podium": [0]})
    with pytest.raises(ValueError, match="inconnu"):
        get_target(df, "unknown")


def test_apply_sample_limit_zero_returns_same() -> None:
    X_t = pd.DataFrame({"a": range(10)})
    y_t = np.arange(10)
    X_v = pd.DataFrame({"a": range(5)})
    y_v = np.arange(5)
    Xt, yt, Xv, yv = apply_sample_limit(X_t, y_t, X_v, y_v, 0)
    assert len(Xt) == 10
    assert len(Xv) == 5


def test_apply_sample_limit_truncates() -> None:
    X_t = pd.DataFrame({"a": range(500)})
    y_t = np.arange(500)
    X_v = pd.DataFrame({"a": range(200)})
    y_v = np.arange(200)
    Xt, yt, Xv, yv = apply_sample_limit(X_t, y_t, X_v, y_v, 100)
    assert len(Xt) == 100
    # n_valid = min(len(X_valid), max(1000, limit // 5)) -> min(200, 1000) == 200
    assert len(Xv) == 200
