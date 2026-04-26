"""
Utilitaires partagés pour l'entraînement et l'inférence ML.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from f1bets.constants import FEATURE_COLUMNS
from f1bets.data.split import split_by_cutoffs
from f1bets.modeling.temporal_cv import temporal_train_valid_split


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Aligne sur FEATURE_COLUMNS ; colonnes manquantes = 0 (compat anciens parquet)."""
    out = df.copy()
    for col in FEATURE_COLUMNS:
        if col not in out.columns:
            out[col] = 0
    return out[list(FEATURE_COLUMNS)].fillna(0)


def n_features_in_model(model: Any) -> int | None:
    """Nombre de features vu à l'entraînement (sklearn / CalibratedClassifierCV / stacking)."""
    if model is None:
        return None
    if hasattr(model, "n_features_in_") and model.n_features_in_ is not None:
        return int(model.n_features_in_)
    if hasattr(model, "calibrated_classifiers_") and model.calibrated_classifiers_:
        est = model.calibrated_classifiers_[0].estimator
        if hasattr(est, "n_features_in_") and est.n_features_in_ is not None:
            return int(est.n_features_in_)
    if hasattr(model, "lgbm") and hasattr(model.lgbm, "n_features_in_"):
        return int(model.lgbm.n_features_in_)
    return None


def align_X_to_model(model: Any, X: pd.DataFrame) -> pd.DataFrame:
    """
    Tronque les colonnes pour matcher le modèle (ex. joblib 9 features vs FEATURE_COLUMNS 18).
    """
    n = n_features_in_model(model)
    if n is None:
        return X
    if X.shape[1] == n:
        return X
    if X.shape[1] > n:
        cols = list(X.columns)[:n]
        return X[cols].copy()
    # X trop petit : compléter avec FEATURE_COLUMNS dans l'ordre
    want = list(FEATURE_COLUMNS)[:n]
    out = pd.DataFrame(index=X.index)
    for c in want:
        out[c] = X[c] if c in X.columns else 0.0
    return out


def get_target(df: pd.DataFrame, target: str) -> np.ndarray:
    if target == "podium":
        return df["target_podium"].to_numpy()
    if target == "top10":
        return df["target_top10"].to_numpy()
    if target == "dnf":
        return df.get("target_dnf", pd.Series([0] * len(df), dtype=int)).to_numpy()
    raise ValueError("target inconnu")


def get_train_valid_masks(
    df: pd.DataFrame,
    train_end: tuple[int, int] = (2019, 21),
    valid_end: tuple[int, int] = (2021, 22),
    use_temporal_cv: bool = True,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Masques train/valid. Par défaut : découpe temporelle sur les événements (GP),
    sans fuite du futur. Retombe sur split_by_cutoffs ou découpe par lignes si vide.
    """
    if use_temporal_cv:
        train_mask, valid_mask = temporal_train_valid_split(
            df, train_frac=0.7, valid_frac=0.15
        )
        if train_mask.sum() > 0 and valid_mask.sum() > 0:
            return train_mask, valid_mask

    train_mask, valid_mask, _ = split_by_cutoffs(
        df, train_end=train_end, valid_end=valid_end
    )
    if train_mask.sum() == 0 or valid_mask.sum() == 0:
        s = pd.to_numeric(df["season"], errors="coerce")
        r = pd.to_numeric(df["round"], errors="coerce")
        sr = (s.fillna(1e9) * 100 + r.fillna(99)).to_numpy()
        order = np.argsort(sr)
        n = len(df)
        cut1 = int(n * 0.7)
        cut2 = int(n * 0.85)
        train_idx = order[:cut1]
        valid_idx = order[cut1:cut2]
        train_mask = np.zeros(n, dtype=bool)
        valid_mask = np.zeros(n, dtype=bool)
        train_mask[train_idx] = True
        valid_mask[valid_idx] = True
    return train_mask, valid_mask


def apply_sample_limit(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    X_valid: pd.DataFrame,
    y_valid: np.ndarray,
    limit: int,
) -> tuple[pd.DataFrame, np.ndarray, pd.DataFrame, np.ndarray]:
    if not limit or limit <= 0:
        return X_train, y_train, X_valid, y_valid
    n_train = min(len(X_train), limit)
    n_valid = min(len(X_valid), max(1000, limit // 5))
    return (
        X_train.iloc[:n_train],
        y_train[:n_train],
        X_valid.iloc[:n_valid],
        y_valid[:n_valid],
    )
