"""
Cross-validation temporelle sur (season, round) : pas d'entraînement sur le futur.
"""

from __future__ import annotations

import numpy as np
import pandas as pd


def event_key(df: pd.DataFrame) -> pd.Series:
    s = pd.to_numeric(df["season"], errors="coerce").fillna(1e9)
    r = pd.to_numeric(df["round"], errors="coerce").fillna(99)
    return (s * 100 + r).astype(int)


def temporal_train_valid_split(
    df: pd.DataFrame,
    train_frac: float = 0.7,
    valid_frac: float = 0.15,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Découpe par ordre chronologique des GP (clés season*100+round uniques).
    train_frac / valid_frac sur la liste des événements uniques.
    """
    k = event_key(df)
    unique_sorted = np.sort(k.unique())
    n = len(unique_sorted)
    if n == 0:
        return np.zeros(len(df), dtype=bool), np.zeros(len(df), dtype=bool)
    i_train = max(1, int(n * train_frac))
    i_val = max(i_train + 1, int(n * (train_frac + valid_frac)))
    i_train = min(i_train, n - 1)
    i_val = min(max(i_val, i_train + 1), n)
    train_keys = set(unique_sorted[:i_train].tolist())
    val_keys = set(unique_sorted[i_train:i_val].tolist())
    train_mask = k.isin(train_keys).to_numpy(dtype=bool)
    valid_mask = k.isin(val_keys).to_numpy(dtype=bool)
    return train_mask, valid_mask


def iter_temporal_folds(
    df: pd.DataFrame, n_splits: int = 4
) -> list[tuple[np.ndarray, np.ndarray]]:
    """
    Folds glissants : pour chaque fold k, train = premiers événements jusqu'au cut k,
    valid = bloc suivant (environ 1/n_splits des événements restants).
    """
    k = event_key(df)
    unique_sorted = np.sort(k.unique())
    n = len(unique_sorted)
    if n < n_splits + 2:
        tr, va = temporal_train_valid_split(df, 0.7, 0.15)
        return [(tr, va)]
    folds: list[tuple[np.ndarray, np.ndarray]] = []
    min_train_events = max(5, n // (n_splits + 1))
    for fold in range(n_splits):
        cut_train = min_train_events + fold * max(1, (n - min_train_events) // (n_splits + 1))
        cut_train = min(cut_train, n - 2)
        cut_val = min(cut_train + max(1, (n - cut_train) // 3), n - 1)
        train_keys = set(unique_sorted[:cut_train].tolist())
        val_keys = set(unique_sorted[cut_train:cut_val].tolist())
        train_mask = k.isin(train_keys).to_numpy(dtype=bool)
        valid_mask = k.isin(val_keys).to_numpy(dtype=bool)
        if train_mask.sum() > 0 and valid_mask.sum() > 0:
            folds.append((train_mask, valid_mask))
    return folds if folds else [temporal_train_valid_split(df, 0.7, 0.15)]
