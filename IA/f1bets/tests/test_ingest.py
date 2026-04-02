"""Tests pour f1bets.data.ingest."""

import pandas as pd

from f1bets.data.ingest import merge_core, validate_basic


def test_validate_basic_coerces_season_round() -> None:
    tables = {
        "races": pd.DataFrame(
            {
                "season": ["2024", "2024"],
                "round": ["1", "2"],
                "grand_prix_date": ["a", "b"],
                "circuit_id": ["c1", "c1"],
                "circuit_name": ["n", "n"],
                "country": ["X", "X"],
            }
        )
    }
    validate_basic(tables)
    assert str(tables["races"]["season"].dtype) == "Int64"


def test_merge_core_without_incidents() -> None:
    tables = {
        "races": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "grand_prix_date": ["d"],
                "circuit_id": ["c1"],
                "circuit_name": ["n"],
                "country": ["X"],
            }
        ),
        "results": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "constructor_id": ["t1"],
                "grid": [1],
                "position": [1],
                "status": ["Finished"],
                "points": [25.0],
                "fastest_lap": [1],
                "pitstops": [2],
            }
        ),
        "qualifying": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "q1": ["1:20"],
                "q2": ["1:19"],
                "q3": ["1:18"],
                "qual_pos": [1],
            }
        ),
        "incidents": pd.DataFrame(),
    }
    merged = merge_core(tables)
    assert len(merged) == 1
    assert "qual_pos" in merged.columns
    assert "circuit_name" in merged.columns


def test_merge_core_with_incidents() -> None:
    tables = {
        "races": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "grand_prix_date": ["d"],
                "circuit_id": ["c1"],
                "circuit_name": ["n"],
                "country": ["X"],
            }
        ),
        "results": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "constructor_id": ["t1"],
                "grid": [1],
                "position": [1],
                "status": ["Finished"],
                "points": [25.0],
                "fastest_lap": [1],
                "pitstops": [2],
            }
        ),
        "qualifying": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "q1": ["1:20"],
                "q2": ["1:19"],
                "q3": ["1:18"],
                "qual_pos": [1],
            }
        ),
        "incidents": pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "dnf_bool": [False],
                "sc_laps": [pd.NA],
            }
        ),
    }
    merged = merge_core(tables)
    assert "dnf_bool" in merged.columns
