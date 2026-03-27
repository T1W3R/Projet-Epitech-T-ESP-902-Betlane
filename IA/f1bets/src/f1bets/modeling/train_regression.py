"""Régression position finale : LGBM / XGBoost, option stacking."""

from __future__ import annotations

import argparse

import numpy as np
import pandas as pd
from joblib import dump
from lightgbm import LGBMRegressor
from sklearn.linear_model import Ridge

from f1bets.config import PROCESSED_DIR, REGRESSION_DIR
from f1bets.modeling.common import (
    apply_sample_limit,
    build_features,
    get_train_valid_masks,
)
from f1bets.modeling.evaluate import (
    compute_regression_metrics,
    plot_residuals,
    save_metrics_csv,
)
from f1bets.utils.io import read_parquet

try:
    from xgboost import XGBRegressor

    _HAS_XGB = True
except ImportError:
    _HAS_XGB = False


def _target_position(df: pd.DataFrame) -> np.ndarray:
    return pd.to_numeric(df["position"], errors="coerce").fillna(20.0).clip(1, 30).to_numpy()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument(
        "--ensemble",
        action="store_true",
        help="Stacking LGBM + XGB avec méta Ridge sur les prédictions",
    )
    args = parser.parse_args()

    metrics_path = REGRESSION_DIR / "metrics" / "regression_metrics.csv"
    metrics_path.parent.mkdir(parents=True, exist_ok=True)

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df)
    y = _target_position(df)

    train_mask, valid_mask = get_train_valid_masks(df)
    X_train, y_train = X[train_mask], y[train_mask]
    X_valid, y_valid = X[valid_mask], y[valid_mask]

    X_train, y_train, X_valid, y_valid = apply_sample_limit(
        X_train, y_train, X_valid, y_valid, args.limit
    )

    n_est = 200 if args.fast else 500
    lgbm = LGBMRegressor(
        n_estimators=n_est,
        max_depth=7,
        learning_rate=0.05,
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    lgbm.fit(X_train, y_train)
    pred_lgb = lgbm.predict(X_valid)
    metrics_lgb = compute_regression_metrics(y_valid, pred_lgb)

    out_lgb = REGRESSION_DIR / "lgbm"
    out_lgb.mkdir(parents=True, exist_ok=True)
    dump(lgbm, out_lgb / "lgbm_regressor.joblib")
    plot_residuals(y_valid, pred_lgb, out_lgb / "lgbm_residuals.png")
    save_metrics_csv(
        {"model": "lgbm_regressor", **metrics_lgb},
        metrics_path,
    )

    if args.ensemble and _HAS_XGB:
        xgb = XGBRegressor(
            n_estimators=n_est,
            max_depth=7,
            learning_rate=0.05,
            random_state=42,
            n_jobs=-1,
            tree_method="hist",
        )
        xgb.fit(X_train, y_train)
        pred_xgb = xgb.predict(X_valid)
        meta = Ridge(alpha=1.0, random_state=42)
        blend_train = np.column_stack([lgbm.predict(X_train), xgb.predict(X_train)])
        meta.fit(blend_train, y_train)
        blend_valid = np.column_stack([pred_lgb, pred_xgb])
        pred_ens = meta.predict(blend_valid)
        metrics_ens = compute_regression_metrics(y_valid, pred_ens)

        out_ens = REGRESSION_DIR / "ensemble"
        out_ens.mkdir(parents=True, exist_ok=True)
        dump(
            {"lgbm": lgbm, "xgb": xgb, "meta": meta},
            out_ens / "regression_stack.joblib",
        )
        save_metrics_csv(
            {"model": "regression_stack", **metrics_ens},
            metrics_path,
        )

    # Compat : copie RF legacy path si absent (optionnel — on garde LGBM comme défaut API)
    out_rf = REGRESSION_DIR / "rf"
    out_rf.mkdir(parents=True, exist_ok=True)
    if not (out_rf / "rf_regressor.joblib").exists():
        dump(lgbm, out_rf / "rf_regressor.joblib")


if __name__ == "__main__":
    main()
