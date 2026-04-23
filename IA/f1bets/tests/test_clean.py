"""Tests pour f1bets.data.clean."""

import pandas as pd
import pytest

from f1bets.data.clean import (
    clean_incidents,
    clean_qualifying,
    clean_races,
    clean_results,
    normalize_name,
    to_float,
    to_int,
)


def test_to_int_numeric_and_coerce() -> None:
    s = pd.Series(["1", "2", "x"])
    out = to_int(s)
    assert out.iloc[0] == 1
    assert out.iloc[1] == 2
    assert pd.isna(out.iloc[2])


def test_to_float_numeric() -> None:
    s = pd.Series(["1.5", "2"])
    out = to_float(s)
    assert out.iloc[0] == pytest.approx(1.5)
    assert out.iloc[1] == pytest.approx(2.0)


def test_normalize_name_strips() -> None:
    s = pd.Series(["  abc  ", "x"])
    out = normalize_name(s)
    assert out.iloc[0] == "abc"
    assert out.iloc[1] == "x"


def test_clean_results_types() -> None:
    df = pd.DataFrame(
        {
            "season": ["2024", "2024"],
            "round": [1, 2],
            "grid": ["1", "2"],
            "position": ["1", "2"],
            "points": ["25", "18"],
            "fastest_lap": [1, 2],
            "pitstops": [2, 2],
        }
    )
    out = clean_results(df)
    assert str(out["season"].dtype) == "Int64"
    assert out["points"].dtype == float


def test_clean_results_optional_columns_missing() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "grid": [1],
            "position": [1],
            "points": [10.0],
        }
    )
    out = clean_results(df)
    assert len(out) == 1


def test_clean_qualifying_converts_lap_times() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["d1"],
            "q1": ["1:20.0"],
            "q2": ["1:19.5"],
            "q3": ["1:19.0"],
            "qual_pos": [1],
        }
    )
    out = clean_qualifying(df)
    assert out["q1"].iloc[0] == pytest.approx(80.0)
    assert out["qual_pos"].iloc[0] == 1


def test_clean_races() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "circuit_id": ["  monaco  "],
            "circuit_name": [" Monaco "],
        }
    )
    out = clean_races(df)
    assert out["circuit_id"].iloc[0] == "monaco"
    assert out["circuit_name"].iloc[0] == "Monaco"


def test_clean_incidents() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["d1"],
            "dnf_bool": [True],
            "sc_laps": [2],
        }
    )
    out = clean_incidents(df)
    assert out["dnf_bool"].dtype == bool or out["dnf_bool"].iloc[0] is True


def test_clean_incidents_optional_sc_laps() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["d1"],
            "dnf_bool": [False],
        }
    )
    out = clean_incidents(df)
    assert len(out) == 1
