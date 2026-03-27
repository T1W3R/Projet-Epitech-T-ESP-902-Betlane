import argparse

import numpy as np
import pandas as pd
from joblib import dump
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression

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


def fit_calibrated_lgbm(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    *,
    fast: bool = False,
) -> CalibratedClassifierCV:
    """
    LGBM + CalibratedClassifierCV (isotonic), même logique que le CLI d'entraînement podium/top10.
    """
    lgbm_params = {
        "n_estimators": 200 if fast else 500,
        "max_depth": 7,
        "learning_rate": 0.05,
        "class_weight": "balanced",
        "random_state": 42,
        "n_jobs": -1,
        "verbose": -1,
    }
    lgbm = LGBMClassifier(**lgbm_params)
    clf_cal = CalibratedClassifierCV(lgbm, method="isotonic", cv=3)
    clf_cal.fit(X_train, y_train)
    return clf_cal


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--target", choices=["podium", "top10", "dnf"], required=True
    )
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument(
        "--dnf-logreg",
        action="store_true",
        help="Pour target=dnf : base LogisticRegression régularisée + calibration sigmoid (événements rares)",
    )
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

    unique_classes = np.unique(y_train)
    if len(unique_classes) < 2:
        print(
            f"Warning: Only one class present in target. Skipping target '{args.target}'."
        )
        return

    use_logreg_dnf = args.target == "dnf" and args.dnf_logreg
    if use_logreg_dnf:
        base = LogisticRegression(
            C=0.5,
            max_iter=800,
            class_weight="balanced",
            random_state=42,
        )
        clf_cal = CalibratedClassifierCV(base, method="sigmoid", cv=3)
        clf_cal.fit(X_train, y_train)
    else:
        clf_cal = fit_calibrated_lgbm(X_train, y_train, fast=args.fast)

    if len(unique_classes) == 2:
        proba = clf_cal.predict_proba(X_valid)[:, 1]
    else:
        proba = clf_cal.predict_proba(X_valid)

    metrics = compute_metrics(y_valid, proba)

    suffix = "logreg_cal" if use_logreg_dnf else "lgbm_cal"
    out_dir = ADVANCED_DIR / args.target / ("logreg" if use_logreg_dnf else "lgbm")
    out_dir.mkdir(parents=True, exist_ok=True)
    fname = "logreg_cal.joblib" if use_logreg_dnf else "lgbm_cal.joblib"
    dump(clf_cal, out_dir / fname)

    plot_roc_curve(y_valid, proba, out_dir / f"{suffix}_roc.png")
    plot_pr_curve(y_valid, proba, out_dir / f"{suffix}_pr.png")
    plot_calibration_curve(y_valid, proba, out_dir / f"{suffix}_calibration.png")

    save_metrics_csv(
        {"model": suffix, "target": args.target, **metrics},
        ADVANCED_DIR / "metrics" / "metrics.csv",
    )


if __name__ == "__main__":
    main()
