from pathlib import Path
import argparse
import pandas as pd
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import train_test_split
from joblib import dump

from f1bets.config import PROCESSED_DIR, BASELINES_DIR
from f1bets.utils.io import read_parquet
from f1bets.data.split import split_by_cutoffs
from f1bets.modeling.evaluate import compute_metrics, plot_roc_curve, plot_pr_curve, plot_calibration_curve, save_metrics_csv


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    features = [
        "grid",
        "qual_pos",
        "driver_form_3",
        "driver_form_5",
        "team_form_3",
        "team_form_5",
        "qual_delta",
        "circuit_perf_driver",
        "weather_risk",
    ]
    X = df[features].copy()
    return X.fillna(0)


def get_target(df: pd.DataFrame, target: str) -> np.ndarray:
    if target == "podium":
        return df["target_podium"].to_numpy()
    if target == "top10":
        return df["target_top10"].to_numpy()
    raise ValueError("target inconnu")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", choices=["podium", "top10"], required=True)
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df)
    y = get_target(df, args.target)

    train_mask, valid_mask, _ = split_by_cutoffs(
        df, train_end=(2019, 21), valid_end=(2021, 22))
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
    X_train, y_train = X[train_mask], y[train_mask]
    X_valid, y_valid = X[valid_mask], y[valid_mask]
    if args.limit and args.limit > 0:
        n_train = min(len(X_train), args.limit)
        n_valid = min(len(X_valid), max(1000, args.limit // 5))
        X_train = X_train.iloc[:n_train]
        y_train = y_train[:n_train]
        X_valid = X_valid.iloc[:n_valid]
        y_valid = y_valid[:n_valid]

    lr = LogisticRegression(max_iter=1000 if args.fast else 2000, class_weight="balanced", solver="saga")
    lr_cal = CalibratedClassifierCV(lr, method="isotonic", cv=(2 if args.fast else 3))
    lr_cal.fit(X_train, y_train)
    proba_lr = lr_cal.predict_proba(X_valid)[:, 1]

    rf = RandomForestClassifier(n_estimators=(150 if args.fast else 400), max_depth=None, class_weight="balanced_subsample", random_state=42, n_jobs=-1)
    rf_cal = CalibratedClassifierCV(rf, method="isotonic", cv=(2 if args.fast else 3))
    rf_cal.fit(X_train, y_train)
    proba_rf = rf_cal.predict_proba(X_valid)[:, 1]

    metrics_lr = compute_metrics(y_valid, proba_lr)
    metrics_rf = compute_metrics(y_valid, proba_rf)

    out_dir = BASELINES_DIR / args.target
    out_dir.mkdir(parents=True, exist_ok=True)
    dump(lr_cal, out_dir / "logreg_cal.joblib")
    dump(rf_cal, out_dir / "rf_cal.joblib")

    plot_roc_curve(y_valid, proba_lr, out_dir / "logreg_roc.png")
    plot_pr_curve(y_valid, proba_lr, out_dir / "logreg_pr.png")
    plot_calibration_curve(y_valid, proba_lr, out_dir /
                           "logreg_calibration.png")

    plot_roc_curve(y_valid, proba_rf, out_dir / "rf_roc.png")
    plot_pr_curve(y_valid, proba_rf, out_dir / "rf_pr.png")
    plot_calibration_curve(y_valid, proba_rf, out_dir / "rf_calibration.png")

    save_metrics_csv({"model": "logreg_cal", "target": args.target,
                     **metrics_lr}, BASELINES_DIR / "metrics" / "metrics.csv")
    save_metrics_csv({"model": "rf_cal", "target": args.target,
                     **metrics_rf}, BASELINES_DIR / "metrics" / "metrics.csv")


if __name__ == "__main__":
    main()
