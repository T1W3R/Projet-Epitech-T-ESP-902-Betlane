import pandas as pd
import numpy as np
from f1bets.utils.io import load_interim_table, save_processed


def sort_key(df: pd.DataFrame) -> pd.Series:
    return df["season"].astype("Int64").astype(int) * 100 + df["round"].astype("Int64").astype(int)


def add_rolling_forms(df: pd.DataFrame) -> pd.DataFrame:
    df = df.sort_values(["driver_id", "season", "round"])
    df["driver_points_shift"] = df.groupby("driver_id")["points"].shift(1)
    df["driver_form_3"] = df.groupby("driver_id")["driver_points_shift"].rolling(
        window=3, min_periods=1).mean().reset_index(level=0, drop=True)
    df["driver_form_5"] = df.groupby("driver_id")["driver_points_shift"].rolling(
        window=5, min_periods=1).mean().reset_index(level=0, drop=True)
    df = df.sort_values(["constructor_id", "season", "round"])
    df["team_points_shift"] = df.groupby("constructor_id")["points"].shift(1)
    df["team_form_3"] = df.groupby("constructor_id")["team_points_shift"].rolling(
        window=3, min_periods=1).mean().reset_index(level=0, drop=True)
    df["team_form_5"] = df.groupby("constructor_id")["team_points_shift"].rolling(
        window=5, min_periods=1).mean().reset_index(level=0, drop=True)
    return df


def add_qual_delta(df: pd.DataFrame) -> pd.DataFrame:
    df["qual_delta"] = (df["qual_pos"] - df["grid"]).astype("Int64")
    return df


def add_circuit_perf_driver(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["circuit_perf_driver"] = []
        return df
    df = df.sort_values(["driver_id", "circuit_id", "season", "round"])
    pos_prev = df.groupby(["driver_id", "circuit_id"])['position'].shift(1)
    pos_prev_num = pd.to_numeric(pos_prev, errors="coerce")
    keys = [df["driver_id"], df["circuit_id"]]
    cum_sum = pos_prev_num.groupby(keys).cumsum()
    cum_cnt = pos_prev_num.notna().groupby(keys).cumsum()
    df["circuit_perf_driver"] = (cum_sum / cum_cnt)
    return df


def add_weather_risk(df: pd.DataFrame) -> pd.DataFrame:
    if "rain_bool" not in df.columns:
        df["rain_bool"] = 0
    df["weather_risk"] = pd.to_numeric(
        df["rain_bool"], errors="coerce").fillna(0).astype(int)
    return df


def add_targets(df: pd.DataFrame) -> pd.DataFrame:
    pos = pd.to_numeric(df["position"], errors="coerce")
    df["target_podium"] = (pos <= 3).astype(int)
    df["target_top10"] = (pos <= 10).astype(int)
    return df


def build_future_features(history_df: pd.DataFrame, season: int, round_: int, entries_df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    hist = history_df.copy()
    hist["season"] = pd.to_numeric(
        hist["season"], errors="coerce").astype("Int64")
    hist["round"] = pd.to_numeric(
        hist["round"], errors="coerce").astype("Int64")
    key_hist = sort_key(hist)
    target_key = int(season) * 100 + int(round_)
    hist = hist[key_hist < target_key]
    hist = add_rolling_forms(hist)
    hist = add_circuit_perf_driver(hist)
    last_driver_forms = hist.sort_values(["driver_id", "season", "round"]).groupby(
        "driver_id").tail(1)[["driver_id", "driver_form_3", "driver_form_5"]].copy()
    last_driver_forms["driver_id"] = last_driver_forms["driver_id"].astype(str)
    last_team_forms = hist.sort_values(["constructor_id", "season", "round"]).groupby(
        "constructor_id").tail(1)[["constructor_id", "team_form_3", "team_form_5"]].copy()
    last_team_forms["constructor_id"] = last_team_forms["constructor_id"].astype(
        str)
    feats_cols = [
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
    e = entries_df.copy()
    e["driver_id"] = e["driver_id"].astype(str)
    if "constructor_id" in e.columns:
        e["constructor_id"] = e["constructor_id"].astype(str)
    else:
        e["constructor_id"] = ""
    e["season"] = int(season)
    e["round"] = int(round_)
    e = e.merge(last_driver_forms, on="driver_id", how="left")
    e = e.merge(last_team_forms, on="constructor_id", how="left")
    if "circuit_id" in e.columns:
        hist_circ = hist[["driver_id", "circuit_id", "season", "round", "circuit_perf_driver"]].dropna(
            subset=["circuit_perf_driver"]) if "circuit_perf_driver" in hist.columns else pd.DataFrame(columns=["driver_id", "circuit_id", "season", "round", "circuit_perf_driver"])
        if not hist_circ.empty:
            hist_circ = hist_circ.sort_values(["driver_id", "circuit_id", "season", "round"]).groupby([
                "driver_id", "circuit_id"]).tail(1).copy()
            hist_circ["driver_id"] = hist_circ["driver_id"].astype(str)
            hist_circ["circuit_id"] = hist_circ["circuit_id"].astype(str)
            e["circuit_id"] = e["circuit_id"].astype(str)
            e = e.merge(hist_circ[["driver_id", "circuit_id", "circuit_perf_driver"]], on=[
                        "driver_id", "circuit_id"], how="left")
        else:
            e["circuit_perf_driver"] = np.nan
    else:
        e["circuit_perf_driver"] = np.nan
    if "grid" not in e.columns:
        e["grid"] = np.nan
    if "qual_pos" not in e.columns:
        e["qual_pos"] = np.nan
    e = add_qual_delta(e)
    e = add_weather_risk(e)
    X = e[[
        "grid",
        "qual_pos",
        "driver_form_3",
        "driver_form_5",
        "team_form_3",
        "team_form_5",
        "qual_delta",
        "circuit_perf_driver",
        "weather_risk",
    ]].fillna(0)
    sub = e[["driver_id"]].copy()
    return sub, X


def run() -> None:
    df = load_interim_table("merged_enriched")
    df = add_rolling_forms(df)
    df = add_qual_delta(df)
    df = add_circuit_perf_driver(df)
    df = add_weather_risk(df)
    df = add_targets(df)
    df["season"] = pd.to_numeric(df["season"], errors="coerce").astype("Int64")
    df["round"] = pd.to_numeric(df["round"], errors="coerce").astype("Int64")
    save_processed(df, "train")


if __name__ == "__main__":
    run()
