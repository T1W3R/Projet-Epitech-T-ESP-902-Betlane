"""
Stacking LGBM + XGB (niveau 0) + LogisticRegression (niveau 1) + calibration sigmoid (Platt).
"""

from __future__ import annotations

import argparse
from typing import Any

import numpy as np
import pandas as pd
from joblib import dump, load
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression

from f1bets.config import ADVANCED_DIR, PROCESSED_DIR
from f1bets.modeling.common import (
    align_X_to_model,
    apply_sample_limit,
    build_features,
    get_target,
    get_train_valid_masks,
)
from f1bets.modeling.evaluate import (
    compute_metrics,
    plot_calibration_curve,
    plot_pr_curve,
    plot_roc_curve,
    save_metrics_csv,
)
from f1bets.utils.io import read_parquet

try:
    from xgboost import XGBClassifier

    _HAS_XGB = True
except ImportError:
    _HAS_XGB = False


class StackedProbaClassifier:
    """Bundle sérialisable : LGBM + XGB + méta LogisticRegression (+ calibration optionnelle)."""

    def __init__(
        self,
        lgbm: Any,
        xgb: Any,
        meta: Any,
        calibrator: Any | None = None,
    ) -> None:
        self.lgbm = lgbm
        self.xgb = xgb
        self.meta = meta
        self.calibrator = calibrator

    def _stack_probas(self, X: pd.DataFrame) -> np.ndarray:
        X1 = align_X_to_model(self.lgbm, X)
        X2 = align_X_to_model(self.xgb, X)
        p1 = self.lgbm.predict_proba(X1)[:, 1]
        p2 = self.xgb.predict_proba(X2)[:, 1]
        return np.column_stack([p1, p2])

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        Z = self._stack_probas(X)
        if self.calibrator is not None:
            return self.calibrator.predict_proba(Z)
        return self.meta.predict_proba(Z)

    @property
    def classes_(self) -> np.ndarray:
        return self.meta.classes_ if self.calibrator is None else self.calibrator.classes_

    @property
    def n_features_in_(self) -> int:
        return int(self.lgbm.n_features_in_)


def train_stacking(
    target: str,
    fast: bool = False,
    limit: int = 0,
    use_platt: bool = True,
) -> None:
    if not _HAS_XGB:
        raise RuntimeError("xgboost requis pour le stacking")

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df)
    y = get_target(df, target)

    train_mask, valid_mask = get_train_valid_masks(df)
    X_train, y_train = X[train_mask], y[train_mask]
    X_valid, y_valid = X[valid_mask], y[valid_mask]

    X_train, y_train, X_valid, y_valid = apply_sample_limit(
        X_train, y_train, X_valid, y_valid, limit
    )

    unique_classes = np.unique(y_train)
    if len(unique_classes) < 2:
        print(f"Skip stacking {target}: une seule classe")
        return

    n_est = 200 if fast else 400
    lgbm = LGBMClassifier(
        n_estimators=n_est,
        max_depth=7,
        learning_rate=0.05,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    xgb = XGBClassifier(
        n_estimators=n_est,
        max_depth=7,
        learning_rate=0.05,
        random_state=42,
        n_jobs=-1,
        tree_method="hist",
    )
    lgbm.fit(X_train, y_train)
    xgb.fit(X_train, y_train)

    Z_valid = np.column_stack(
        [lgbm.predict_proba(X_valid)[:, 1], xgb.predict_proba(X_valid)[:, 1]]
    )
    meta = LogisticRegression(max_iter=500, random_state=42, class_weight="balanced")
    meta.fit(Z_valid, y_valid)

    calibrator = None
    if use_platt:
        Z_train_meta = np.column_stack(
            [
                lgbm.predict_proba(X_train)[:, 1],
                xgb.predict_proba(X_train)[:, 1],
            ]
        )
        cal = CalibratedClassifierCV(
            LogisticRegression(max_iter=300, random_state=42),
            method="sigmoid",
            cv=2,
        )
        try:
            cal.fit(Z_train_meta, y_train)
            calibrator = cal
        except ValueError:
            calibrator = None

    model = StackedProbaClassifier(lgbm, xgb, meta, calibrator)
    proba = model.predict_proba(X_valid)[:, 1]
    metrics = compute_metrics(y_valid, proba)

    out_dir = ADVANCED_DIR / target / "stacking"
    out_dir.mkdir(parents=True, exist_ok=True)
    dump(model, out_dir / "stack_cal.joblib")

    plot_roc_curve(y_valid, proba, out_dir / "stack_roc.png")
    plot_pr_curve(y_valid, proba, out_dir / "stack_pr.png")
    plot_calibration_curve(y_valid, proba, out_dir / "stack_calibration.png")
    save_metrics_csv(
        {"model": "stack_cal", "target": target, **metrics},
        ADVANCED_DIR / "metrics" / "metrics.csv",
    )


def load_stacking(target: str) -> StackedProbaClassifier:
    path = ADVANCED_DIR / target / "stacking" / "stack_cal.joblib"
    return load(path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", choices=["podium", "top10", "dnf"], required=True)
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--no-platt", action="store_true")
    args = parser.parse_args()
    train_stacking(
        args.target,
        fast=args.fast,
        limit=args.limit,
        use_platt=not args.no_platt,
    )


if __name__ == "__main__":
    main()
