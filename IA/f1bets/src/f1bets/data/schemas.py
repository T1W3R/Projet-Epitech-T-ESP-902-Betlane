from __future__ import annotations

import pandas as pd

REQUIRED_COLUMNS: dict[str, list[str]] = {
    "races": [
        "season",
        "round",
        "grand_prix_date",
        "circuit_id",
        "circuit_name",
        "country",
    ],
    "results": [
        "season",
        "round",
        "driver_id",
        "constructor_id",
        "grid",
        "position",
        "status",
        "points",
        "fastest_lap",
        "pitstops",
    ],
    "qualifying": [
        "season",
        "round",
        "driver_id",
        "q1",
        "q2",
        "q3",
        "qual_pos",
    ],
    "circuits": ["circuit_id", "name", "country"],
    "weather": ["season", "round", "air_temp_c", "track_temp_c", "rain_bool"],
    "incidents": ["season", "round", "driver_id", "dnf_bool", "sc_laps"],
    "sprint_results": [
        "season",
        "round",
        "driver_id",
        "constructor_id",
        "grid",
        "position",
        "status",
        "points",
        "fastest_lap",
        "pitstops",
        "session_type",
    ],
    "sprint_qualifying": [
        "season",
        "round",
        "driver_id",
        "sq1",
        "sq2",
        "sq3",
        "sq_pos",
        "session_type",
    ],
}


def check_required_columns(df: pd.DataFrame, table: str) -> bool:
    cols = set(REQUIRED_COLUMNS.get(table, []))
    return cols.issubset(set(df.columns))


def assert_required_columns(df: pd.DataFrame, table: str) -> None:
    if not check_required_columns(df, table):
        missing = set(REQUIRED_COLUMNS.get(table, [])) - set(df.columns)
        raise ValueError(f"Missing columns for {table}: {sorted(missing)}")
