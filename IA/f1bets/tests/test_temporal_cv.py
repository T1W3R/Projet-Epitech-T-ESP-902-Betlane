"""Tests pour f1bets.modeling.temporal_cv."""

import numpy as np
import pandas as pd

from f1bets.modeling.temporal_cv import (
    event_key,
    iter_temporal_folds,
    temporal_train_valid_split,
)


def test_event_key_basic() -> None:
    df = pd.DataFrame({"season": [2024], "round": [5]})
    k = event_key(df)
    assert k.iloc[0] == 202405


def test_event_key_fills_nan() -> None:
    df = pd.DataFrame({"season": [None], "round": [None]})
    k = event_key(df)
    assert k.iloc[0] == int(1e9 * 100 + 99)


def test_temporal_split_no_overlap() -> None:
    rows = []
    for ev in range(20):
        s, r = 2020 + ev // 10, (ev % 10) + 1
        rows.append({"season": s, "round": r, "x": ev})
    df = pd.DataFrame(rows)
    tr, va = temporal_train_valid_split(df, train_frac=0.7, valid_frac=0.15)
    assert np.all(~(tr & va))


def test_temporal_split_chronological_train_before_valid() -> None:
    df = pd.DataFrame(
        {
            "season": [2024] * 10,
            "round": list(range(1, 11)),
        }
    )
    tr, va = temporal_train_valid_split(df, train_frac=0.5, valid_frac=0.3)
    if tr.sum() and va.sum():
        max_train_key = event_key(df).to_numpy()[tr].max()
        min_valid_key = event_key(df).to_numpy()[va].min()
        assert max_train_key <= min_valid_key


def test_temporal_split_empty_df() -> None:
    df = pd.DataFrame(columns=["season", "round"])
    tr, va = temporal_train_valid_split(df)
    assert tr.sum() == 0
    assert va.sum() == 0


def test_iter_temporal_folds_returns_list() -> None:
    df = pd.DataFrame(
        {
            "season": [2024] * 30,
            "round": list(range(1, 31)),
        }
    )
    folds = iter_temporal_folds(df, n_splits=4)
    assert len(folds) >= 1
    for tr, va in folds:
        assert tr.sum() > 0 and va.sum() > 0


def test_iter_temporal_folds_train_before_valid_keys() -> None:
    df = pd.DataFrame(
        {
            "season": [2024] * 20,
            "round": list(range(1, 21)),
        }
    )
    k = event_key(df).to_numpy()
    for tr, va in iter_temporal_folds(df, n_splits=3):
        if tr.sum() and va.sum():
            assert k[tr].max() <= k[va].min()


def test_iter_temporal_folds_few_events_fallback() -> None:
    df = pd.DataFrame({"season": [2024, 2024], "round": [1, 2]})
    folds = iter_temporal_folds(df, n_splits=10)
    assert len(folds) >= 1
