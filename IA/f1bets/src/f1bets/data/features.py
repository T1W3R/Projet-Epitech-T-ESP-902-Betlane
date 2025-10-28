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


def add_teammate_gap(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["teammate_gap"] = []
        return df
    df = df.sort_values(["constructor_id", "season", "round"])
    df_copy = df[["season", "round", "constructor_id",
                  "driver_id", "position"]].copy()
    df_copy["position_num"] = pd.to_numeric(
        df_copy["position"], errors="coerce")
    df_copy = df_copy.dropna(subset=["position_num"])
    df_copy["teammate_pos"] = df_copy.groupby(["constructor_id", "season", "round"])["position_num"].transform(
        lambda x: x.iloc[1] if len(x) > 1 and x.iloc[0] is not None else np.nan
    )
    df_merge = df.merge(df_copy[["season", "round", "driver_id", "teammate_pos"]],
                        on=["season", "round", "driver_id"], how="left")
    position_num = pd.to_numeric(df_merge["position"], errors="coerce")
    df_merge["teammate_gap"] = position_num - df_merge["teammate_pos"]
    return df_merge


def add_team_dominance(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["team_dominance"] = []
        return df
    df_copy = df[["season", "round", "constructor_id", "points"]].copy()
    df_copy["points"] = pd.to_numeric(
        df_copy["points"], errors="coerce").fillna(0)
    team_points_season = df_copy.groupby(["season", "constructor_id"])[
        "points"].transform("sum")
    total_points_season = df_copy.groupby("season")["points"].transform("sum")
    df["team_dominance"] = 100 * team_points_season / \
        total_points_season.fillna(1)
    return df


def add_driver_consistency(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["driver_consistency"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    pos = pd.to_numeric(df["position"], errors="coerce")
    df["driver_consistency"] = pos.groupby(df["driver_id"]).rolling(
        window=5, min_periods=1).std().reset_index(level=0, drop=True)
    return df


def add_circuit_type(df: pd.DataFrame) -> pd.DataFrame:
    street_circuits = ["monaco", "baku",
                       "singapore", "miami", "las_vegas", "jedda"]
    high_speed_circuits = ["monza", "spa",
                           "silverstone", "bahrain", "spielberg"]
    df["circuit_type"] = df["circuit_id"].astype(str).str.lower().apply(
        lambda x: 0 if any(c in x for c in street_circuits)
        else (2 if any(c in x for c in high_speed_circuits) else 1)
    )
    return df


def add_season_progress(df: pd.DataFrame) -> pd.DataFrame:
    rounds_per_season = df.groupby("season")["round"].max()
    df = df.merge(rounds_per_season.rename("max_round"),
                  left_on="season", right_index=True, how="left")
    df["season_progress"] = df["round"].astype(
        float) / df["max_round"].fillna(1)
    return df


def add_targets(df: pd.DataFrame) -> pd.DataFrame:
    pos = pd.to_numeric(df["position"], errors="coerce")
    df["target_podium"] = (pos <= 3).fillna(False).astype(int)
    df["target_top10"] = (pos <= 10).fillna(False).astype(int)
    if "dnf_bool" in df.columns:
        df["target_dnf"] = df["dnf_bool"].fillna(False).astype(int)
    else:
        df["target_dnf"] = 0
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
        "driver_id").tail(1)[["driver_id", "driver_form_3", "driver_form_5", "position", "points", "grid", "qual_pos"]].copy()
    last_driver_forms["driver_id"] = last_driver_forms["driver_id"].astype(str)

    last_driver_forms["last_race_position"] = last_driver_forms["position"]
    last_driver_forms["last_race_points"] = last_driver_forms["points"]
    last_driver_forms["last_race_grid"] = last_driver_forms["grid"]
    last_driver_forms["last_race_qual_pos"] = last_driver_forms["qual_pos"]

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
    e = e.merge(last_driver_forms[[
        "driver_id", "driver_form_3", "driver_form_5",
        "last_race_position", "last_race_points", "last_race_grid", "last_race_qual_pos"
    ]], on="driver_id", how="left")
    e = e.merge(last_team_forms, on="constructor_id", how="left")

    # Ajouter momentum de la dernière course
    last_pos = pd.to_numeric(e["last_race_position"], errors="coerce")
    e["momentum_last_race"] = ((last_pos <= 3).fillna(False).astype(int) * 1.0 +
                               (last_pos <= 10).fillna(False).astype(int) * 0.5)
    e["last_points"] = pd.to_numeric(
        e["last_race_points"], errors="coerce").fillna(0)

    last_grid = pd.to_numeric(e["last_race_grid"], errors="coerce")
    e["grid_progress"] = (last_grid - last_pos).fillna(0)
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
    df = add_teammate_gap(df)
    df = add_team_dominance(df)
    df = add_driver_consistency(df)
    df = add_circuit_type(df)
    df = add_season_progress(df)
    df = add_targets(df)
    df["season"] = pd.to_numeric(df["season"], errors="coerce").astype("Int64")
    df["round"] = pd.to_numeric(df["round"], errors="coerce").astype("Int64")
    save_processed(df, "train")


if __name__ == "__main__":
    run()
