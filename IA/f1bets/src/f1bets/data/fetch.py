"""
Fetch **Kaggle** (historique) → ``data/raw/*.csv``.

Attention : ``run()`` avec la source Kaggle **réécrit tout** le dossier raw.
Pour ajouter ou rafraîchir une saison récente sans toucher aux autres années,
utiliser : ``python -m f1bets fetch --season <année>`` (voir ``fetch_season``).
"""

from pathlib import Path
import pandas as pd
import os
from f1bets.config import RAW_DIR, ensure_directories
from f1bets.utils.io import write_csv
from f1bets.data.schemas import REQUIRED_COLUMNS


def create_placeholder_csv(name: str) -> Path:
    cols = REQUIRED_COLUMNS[name]
    df = pd.DataFrame(columns=cols)
    path = RAW_DIR / f"{name}.csv"
    write_csv(df, path)
    return path


def normalize_races(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame()
    if "year" in df.columns:
        out["season"] = df["year"]
    if "round" in df.columns:
        out["round"] = df["round"]
    if "date" in df.columns:
        out["grand_prix_date"] = df["date"]
    if "circuitId" in df.columns:
        out["circuit_id"] = df["circuitId"].astype(str)
    if "name" in df.columns:
        out["circuit_name"] = df["name"]
    if "country" in df.columns:
        out["country"] = df["country"]
    for c in REQUIRED_COLUMNS["races"]:
        if c not in out.columns:
            out[c] = pd.NA
    return out[REQUIRED_COLUMNS["races"]]


def normalize_circuits(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame()
    out["circuit_id"] = df.get("circuitId", pd.Series(dtype=str)).astype(str)
    out["name"] = df.get("name", pd.Series(dtype=str))
    out["country"] = df.get("country", pd.Series(dtype=str))
    for c in REQUIRED_COLUMNS["circuits"]:
        if c not in out.columns:
            out[c] = pd.NA
    return out[REQUIRED_COLUMNS["circuits"]]


def normalize_qualifying(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame()
    out["season"] = df.get("year", pd.Series(dtype="Int64"))
    out["round"] = df.get("round", pd.Series(dtype="Int64"))
    out["driver_id"] = df.get("driverId", pd.Series(dtype=str)).astype(str)
    out["q1"] = df.get("q1", pd.Series(dtype=str))
    out["q2"] = df.get("q2", pd.Series(dtype=str))
    out["q3"] = df.get("q3", pd.Series(dtype=str))
    out["qual_pos"] = df.get("position", pd.Series(dtype="Int64"))
    for c in REQUIRED_COLUMNS["qualifying"]:
        if c not in out.columns:
            out[c] = pd.NA
    return out[REQUIRED_COLUMNS["qualifying"]]


def normalize_results(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame()
    out["season"] = df.get("year", pd.Series(dtype="Int64"))
    out["round"] = df.get("round", pd.Series(dtype="Int64"))
    out["driver_id"] = df.get("driverId", pd.Series(dtype=str)).astype(str)
    out["constructor_id"] = df.get(
        "constructorId", pd.Series(dtype=str)).astype(str)
    out["grid"] = df.get("grid", pd.Series(dtype="Int64"))
    out["position"] = df.get("position", pd.Series(dtype="Int64"))
    out["status"] = df.get("status", pd.Series(dtype=str))
    out["points"] = df.get("points", pd.Series(dtype=float))
    out["fastest_lap"] = df.get("rank", pd.Series(dtype="Int64"))
    out["pitstops"] = pd.NA
    for c in REQUIRED_COLUMNS["results"]:
        if c not in out.columns:
            out[c] = pd.NA
    return out[REQUIRED_COLUMNS["results"]]


def normalize_sprint_results(df: pd.DataFrame) -> pd.DataFrame:
    """Aligne les sprints sur le schéma ``results`` + ``session_type``."""
    if df.empty:
        return pd.DataFrame(columns=REQUIRED_COLUMNS["sprint_results"])
    w = df.copy()
    w["year"] = w["season"]
    w["driverId"] = w["driver_id"]
    w["constructorId"] = w["constructor_id"]
    if "rank" not in w.columns:
        w["rank"] = pd.NA
    base = normalize_results(w)
    base["session_type"] = (
        w["session_type"].astype(str)
        if "session_type" in w.columns
        else pd.Series(["sprint"] * len(base), dtype=str)
    )
    for c in REQUIRED_COLUMNS["sprint_results"]:
        if c not in base.columns:
            base[c] = pd.NA
    return base[REQUIRED_COLUMNS["sprint_results"]]


def normalize_sprint_qualifying(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return pd.DataFrame(columns=REQUIRED_COLUMNS["sprint_qualifying"])
    out = pd.DataFrame()
    out["season"] = df.get("season", pd.Series(dtype="Int64"))
    out["round"] = df.get("round", pd.Series(dtype="Int64"))
    out["driver_id"] = df.get("driver_id", pd.Series(dtype=str)).astype(str)
    out["sq1"] = df.get("sq1", pd.Series(dtype=str))
    out["sq2"] = df.get("sq2", pd.Series(dtype=str))
    out["sq3"] = df.get("sq3", pd.Series(dtype=str))
    out["sq_pos"] = df.get("sq_pos", pd.Series(dtype="Int64"))
    out["session_type"] = df.get(
        "session_type",
        pd.Series(["sprint_qualifying"] * len(df), dtype=str),
    )
    for c in REQUIRED_COLUMNS["sprint_qualifying"]:
        if c not in out.columns:
            out[c] = pd.NA
    return out[REQUIRED_COLUMNS["sprint_qualifying"]]


def import_kaggle_formula1() -> None:
    ensure_directories()
    import kagglehub
    base_path = Path(kagglehub.dataset_download("melissamonfared/formula-1"))
    df_cir_raw = pd.read_csv(base_path / "circuits.csv")
    df_rac_raw = pd.read_csv(base_path / "races.csv")
    df_res_raw = pd.read_csv(base_path / "results.csv")
    df_qua_raw = pd.read_csv(base_path / "qualifying.csv")

    map_race = df_rac_raw[["raceId", "year", "round", "circuitId"]]

    if "year" not in df_res_raw.columns or "round" not in df_res_raw.columns:
        df_res_raw = df_res_raw.merge(map_race, on="raceId", how="left")
    if "year" not in df_qua_raw.columns or "round" not in df_qua_raw.columns:
        df_qua_raw = df_qua_raw.merge(map_race, on="raceId", how="left")

    df_rac_enriched = df_rac_raw.merge(
        df_cir_raw[["circuitId", "country"]], on="circuitId", how="left")

    df_cir = normalize_circuits(df_cir_raw)
    df_rac = normalize_races(df_rac_enriched)
    df_res = normalize_results(df_res_raw)
    df_qua = normalize_qualifying(df_qua_raw)

    write_csv(df_cir, RAW_DIR / "circuits.csv")
    write_csv(df_rac, RAW_DIR / "races.csv")
    write_csv(df_res, RAW_DIR / "results.csv")
    write_csv(df_qua, RAW_DIR / "qualifying.csv")

    if not (RAW_DIR / "weather.csv").exists():
        create_placeholder_csv("weather")
    if not (RAW_DIR / "incidents.csv").exists():
        create_placeholder_csv("incidents")


def run() -> None:
    source = os.getenv("F1BETS_FETCH_SOURCE", "kaggle")
    if source == "kaggle":
        import_kaggle_formula1()


if __name__ == "__main__":
    run()
