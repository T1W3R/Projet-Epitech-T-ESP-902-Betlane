import numpy as np
import pandas as pd
from typing import Tuple, Iterator
from sklearn.model_selection import GroupKFold


def split_by_cutoffs(df: pd.DataFrame, train_end: Tuple[int, int], valid_end: Tuple[int, int]) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    s = pd.to_numeric(df["season"], errors="coerce")
    r = pd.to_numeric(df["round"], errors="coerce")
    s_f = s.fillna(1e9)
    r_f = r.fillna(99)
    sr = s_f * 100 + r_f
    te = train_end[0] * 100 + train_end[1]
    ve = valid_end[0] * 100 + valid_end[1]
    train_mask = sr <= te
    valid_mask = (sr > te) & (sr <= ve)
    test_mask = ~train_mask & ~valid_mask
    return train_mask.values, valid_mask.values, test_mask.values


def group_kfold_by_circuit(df: pd.DataFrame, n_splits: int = 5) -> Iterator[Tuple[np.ndarray, np.ndarray]]:
    gkf = GroupKFold(n_splits=n_splits)
    groups = df["circuit_id"].astype(str)
    X = np.zeros((len(df), 1))
    y = np.zeros(len(df))
    for train_idx, valid_idx in gkf.split(X, y, groups=groups):
        yield train_idx, valid_idx
