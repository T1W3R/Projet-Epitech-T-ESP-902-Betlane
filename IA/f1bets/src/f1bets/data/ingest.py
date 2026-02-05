import pandas as pd
from f1bets.config import ensure_directories
from f1bets.utils.io import load_raw_table, save_interim
from f1bets.data.schemas import assert_required_columns, REQUIRED_COLUMNS


def load_required_raw() -> dict:
    tables = {}
    for name in ["races", "results", "qualifying", "circuits"]:
        df = load_raw_table(name)
        assert_required_columns(df, name)
        tables[name] = df
    for name in ["weather", "incidents"]:
        try:
            df = load_raw_table(name)
            assert_required_columns(df, name)
            tables[name] = df
        except Exception:
            tables[name] = pd.DataFrame(columns=REQUIRED_COLUMNS[name])
    return tables


def validate_basic(tables: dict) -> None:
    if "races" in tables:
        df = tables["races"]
        if not pd.api.types.is_integer_dtype(df["season"]):
            df["season"] = pd.to_numeric(
                df["season"], errors="coerce").astype("Int64")
        if not pd.api.types.is_integer_dtype(df["round"]):
            df["round"] = pd.to_numeric(
                df["round"], errors="coerce").astype("Int64")
        tables["races"] = df


def merge_core(tables: dict) -> pd.DataFrame:
    races = tables["races"][
        ["season", "round", "grand_prix_date",
            "circuit_id", "circuit_name", "country"]
    ]
    results = tables["results"]
    qualifying = tables["qualifying"][
        ["season", "round", "driver_id", "q1", "q2", "q3", "qual_pos"]
    ]
    incidents = tables.get("incidents")
    if incidents is not None and len(incidents.columns) > 0:
        incidents = incidents[["season", "round",
                               "driver_id", "dnf_bool", "sc_laps"]]
    df = results.merge(
        qualifying, on=["season", "round", "driver_id"], how="left")
    df = df.merge(races, on=["season", "round"], how="left")
    if incidents is not None and len(incidents.columns) > 0:
        df = df.merge(
            incidents, on=["season", "round", "driver_id"], how="left")
    return df


def run() -> None:
    ensure_directories()
    tables = load_required_raw()
    validate_basic(tables)
    for name, df in tables.items():
        save_interim(df, name)
    merged = merge_core(tables)
    save_interim(merged, "merged_events")


if __name__ == "__main__":
    run()
