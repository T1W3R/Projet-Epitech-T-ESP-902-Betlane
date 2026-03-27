import argparse
import numpy as np
import pandas as pd
from joblib import dump
from sklearn.calibration import CalibratedClassifierCV
from xgboost import XGBClassifier

from f1bets.config import ADVANCED_DIR, PROCESSED_DIR
from f1bets.modeling.common import (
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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--target", choices=["podium", "top10", "dnf"], required=True
    )
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df)
    y = get_target(df, args.target)

    train_mask, valid_mask = get_train_valid_masks(df)
    X_train, y_train = X[train_mask], y[train_mask]
    X_valid, y_valid = X[valid_mask], y[valid_mask]

    X_train, y_train, X_valid, y_valid = apply_sample_limit(
        X_train, y_train, X_valid, y_valid, args.limit
    )

    xgb_params = {
        "n_estimators": 200 if args.fast else 500,
        "max_depth": 7,
        "learning_rate": 0.05,
        "scale_pos_weight": 1,
        "random_state": 42,
        "n_jobs": -1,
        "tree_method": "hist",
    }

    xgb = XGBClassifier(**xgb_params)
    xgb_cal = CalibratedClassifierCV(xgb, method="isotonic", cv=3)
    xgb_cal.fit(X_train, y_train)
    proba_xgb = xgb_cal.predict_proba(X_valid)[:, 1]

    metrics_xgb = compute_metrics(y_valid, proba_xgb)

    out_dir = ADVANCED_DIR / args.target / "xgb"
    out_dir.mkdir(parents=True, exist_ok=True)
    dump(xgb_cal, out_dir / "xgb_cal.joblib")

    plot_roc_curve(y_valid, proba_xgb, out_dir / "xgb_roc.png")
    plot_pr_curve(y_valid, proba_xgb, out_dir / "xgb_pr.png")
    plot_calibration_curve(y_valid, proba_xgb, out_dir / "xgb_calibration.png")

    save_metrics_csv(
        {"model": "xgb_cal", "target": args.target, **metrics_xgb},
        ADVANCED_DIR / "metrics" / "metrics.csv",
    )


if __name__ == "__main__":
    main()
