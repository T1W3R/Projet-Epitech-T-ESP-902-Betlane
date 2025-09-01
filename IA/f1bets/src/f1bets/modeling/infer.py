from pathlib import Path
import argparse
import pandas as pd
import numpy as np
from joblib import load

from f1bets.config import PROCESSED_DIR, BASELINES_DIR
from f1bets.utils.io import read_parquet


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--season", type=int, required=True)
    parser.add_argument("--round", dest="round_", type=int, required=True)
    parser.add_argument("--target", choices=["podium", "top10"], required=True)
    parser.add_argument(
        "--model", choices=["logreg_cal", "rf_cal"], default="rf_cal")
    args = parser.parse_args()

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    df_gp = df[(df["season"] == args.season) & (
        df["round"] == args.round_)].copy()
    if df_gp.empty:
        raise SystemExit("aucune donnée pour le GP demandé")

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
    X = df_gp[features].fillna(0)

    model_path = BASELINES_DIR / args.target / f"{args.model}.joblib"
    clf = load(model_path)
    proba = clf.predict_proba(X)[:, 1]

    out = pd.DataFrame({
        "driver_id": df_gp["driver_id"].values,
        "proba": proba,
    }).sort_values("proba", ascending=False)
    print(out.head(20).to_string(index=False))


if __name__ == "__main__":
    main()
