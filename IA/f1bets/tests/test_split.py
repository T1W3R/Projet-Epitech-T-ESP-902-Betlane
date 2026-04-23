"""Tests pour f1bets.data.split."""

import numpy as np
import pandas as pd

from f1bets.data.split import group_kfold_by_circuit, split_by_cutoffs


def test_split_by_cutoffs_disjoint_and_exhaustive() -> None:
    df = pd.DataFrame(
        {
            "season": [2020, 2020, 2021, 2021, 2022],
            "round": [1, 2, 1, 2, 1],
        }
    )
    train_m, valid_m, test_m = split_by_cutoffs(
        df, train_end=(2020, 2), valid_end=(2021, 1)
    )
    assert np.all(~(train_m & valid_m))
    assert np.all(~(train_m & test_m))
    assert np.all(~(valid_m & test_m))
    assert np.all(train_m | valid_m | test_m)


def test_split_by_cutoffs_train_before_valid_key() -> None:
    df = pd.DataFrame({"season": [2024], "round": [10]})
    train_m, valid_m, test_m = split_by_cutoffs(
        df, train_end=(2023, 1), valid_end=(2024, 5)
    )
    assert train_m.sum() == 0
    assert valid_m.sum() == 1 or test_m.sum() == 1


def test_split_by_cutoffs_nan_season_round() -> None:
    df = pd.DataFrame({"season": [2024, None], "round": [1, 1]})
    train_m, valid_m, test_m = split_by_cutoffs(
        df, train_end=(2024, 1), valid_end=(2024, 2)
    )
    assert train_m.sum() + valid_m.sum() + test_m.sum() == len(df)


def test_group_kfold_no_circuit_in_both_splits() -> None:
    df = pd.DataFrame(
        {
            "circuit_id": ["A"] * 4 + ["B"] * 4 + ["C"] * 4,
            "season": [2024] * 12,
            "round": list(range(1, 13)),
        }
    )
    for train_idx, valid_idx in group_kfold_by_circuit(df, n_splits=2):
        train_circuits = set(df.iloc[train_idx]["circuit_id"].astype(str))
        valid_circuits = set(df.iloc[valid_idx]["circuit_id"].astype(str))
        assert train_circuits.isdisjoint(valid_circuits)


def test_group_kfold_yields_expected_sizes() -> None:
    df = pd.DataFrame(
        {
            "circuit_id": ["x", "x", "y", "y", "z", "z"],
            "season": [1, 1, 1, 1, 1, 1],
            "round": [1, 2, 1, 2, 1, 2],
        }
    )
    folds = list(group_kfold_by_circuit(df, n_splits=2))
    assert len(folds) >= 1
    for tr, va in folds:
        assert len(tr) > 0
        assert len(va) > 0
