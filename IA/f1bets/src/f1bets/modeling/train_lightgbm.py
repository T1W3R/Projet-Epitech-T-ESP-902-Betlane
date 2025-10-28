from pathlib import Path
import argparse
import pandas as pd
import numpy as np
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import train_test_split
from joblib import dump

from f1bets.config import PROCESSED_DIR, ADVANCED_DIR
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
    if target == "dnf":
        return df.get("target_dnf", pd.Series([0] * len(df), dtype=int)).to_numpy()
    raise ValueError("target inconnu")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--target", choices=["podium", "top10", "dnf"], required=True)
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

    lgbm_params = {
        "n_estimators": 200 if args.fast else 500,
        "max_depth": 7,
        "learning_rate": 0.05,
        "class_weight": "balanced",
        "random_state": 42,
        "n_jobs": -1,
        "verbose": -1
    }

    lgbm = LGBMClassifier(**lgbm_params)
    lgbm_cal = CalibratedClassifierCV(lgbm, method="isotonic", cv=3)
    lgbm_cal.fit(X_train, y_train)

    unique_classes = np.unique(y_train)
    if len(unique_classes) < 2:
        print(
            f"Warning: Only one class present in target. Skipping target '{args.target}'.")
        return

    if len(unique_classes) == 2:
        proba_lgbm = lgbm_cal.predict_proba(X_valid)[:, 1]
    else:
        proba_lgbm = lgbm_cal.predict_proba(X_valid)

    metrics_lgbm = compute_metrics(y_valid, proba_lgbm)

    out_dir = ADVANCED_DIR / args.target / "lgbm"
    out_dir.mkdir(parents=True, exist_ok=True)
    dump(lgbm_cal, out_dir / "lgbm_cal.joblib")

    plot_roc_curve(y_valid, proba_lgbm, out_dir / "lgbm_roc.png")
    plot_pr_curve(y_valid, proba_lgbm, out_dir / "lgbm_pr.png")
    plot_calibration_curve(y_valid, proba_lgbm,
                           out_dir / "lgbm_calibration.png")

    save_metrics_csv({"model": "lgbm_cal", "target": args.target,
                     **metrics_lgbm}, ADVANCED_DIR / "metrics" / "metrics.csv")


if __name__ == "__main__":
    main()
