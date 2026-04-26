import pandas as pd
from pandas import Series
from f1bets.utils.io import load_raw_table, save_interim
from f1bets.utils.time import parse_lap_time_to_seconds


def to_int(series: Series) -> Series:
    return pd.to_numeric(series, errors="coerce").astype("Int64")


def to_float(series: Series) -> Series:
    return pd.to_numeric(series, errors="coerce").astype(float)


def normalize_name(series: Series) -> Series:
    return series.astype(str).str.strip()


def clean_results(df: pd.DataFrame) -> pd.DataFrame:
    df["season"] = to_int(df["season"])
    df["round"] = to_int(df["round"])
    df["grid"] = to_int(df["grid"])
    df["position"] = to_int(df["position"])
    df["points"] = to_float(df["points"])
    df["fastest_lap"] = to_int(
        df.get("fastest_lap")) if "fastest_lap" in df.columns else df.get("fastest_lap")
    df["pitstops"] = to_int(
        df.get("pitstops")) if "pitstops" in df.columns else df.get("pitstops")
    return df


def clean_qualifying(df: pd.DataFrame) -> pd.DataFrame:
    df["season"] = to_int(df["season"])
    df["round"] = to_int(df["round"])
    for c in ["q1", "q2", "q3"]:
        if c in df.columns:
            df[c] = df[c].apply(parse_lap_time_to_seconds)
    df["qual_pos"] = to_int(df["qual_pos"])
    return df


def clean_races(df: pd.DataFrame) -> pd.DataFrame:
    df["season"] = to_int(df["season"])
    df["round"] = to_int(df["round"])
    df["circuit_id"] = normalize_name(df["circuit_id"])
    df["circuit_name"] = normalize_name(df["circuit_name"])
    return df


def clean_incidents(df: pd.DataFrame) -> pd.DataFrame:
    df["season"] = to_int(df["season"])
    df["round"] = to_int(df["round"])
    df["dnf_bool"] = df["dnf_bool"].astype(bool)
    df["sc_laps"] = to_int(
        df["sc_laps"]) if "sc_laps" in df.columns else df.get("sc_laps")
    return df


def run() -> None:
    results = load_raw_table("results")
    qualifying = load_raw_table("qualifying")
    races = load_raw_table("races")

    try:
        incidents = load_raw_table("incidents")
    except (OSError, FileNotFoundError, ValueError):
        incidents = pd.DataFrame()

    results = clean_results(results)
    qualifying = clean_qualifying(qualifying)
    races = clean_races(races)

    if not incidents.empty:
        incidents = clean_incidents(incidents)
        save_interim(incidents, "clean_incidents")

    save_interim(results, "clean_results")
    save_interim(qualifying, "clean_qualifying")
    save_interim(races, "clean_races")


if __name__ == "__main__":
    run()
