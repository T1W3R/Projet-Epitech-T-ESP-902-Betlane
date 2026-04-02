"""Tests pour f1bets.data.enrich."""

import pandas as pd

from f1bets.data.enrich import derive_incidents_from_status


def test_derive_finished_not_dnf() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["d1"],
            "status": ["Finished"],
        }
    )
    out = derive_incidents_from_status(df)
    assert out["dnf_bool"].iloc[0] == False  # noqa: E712


def test_derive_dnf_status() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["d1"],
            "status": ["DNF"],
        }
    )
    out = derive_incidents_from_status(df)
    assert out["dnf_bool"].iloc[0] == True  # noqa: E712


def test_derive_accident_engine() -> None:
    for st in ("Accident", "Engine failure"):
        df = pd.DataFrame(
            {
                "season": [2024],
                "round": [1],
                "driver_id": ["d1"],
                "status": [st],
            }
        )
        out = derive_incidents_from_status(df)
        assert out["dnf_bool"].iloc[0] == True  # noqa: E712


def test_derive_mixed_statuses() -> None:
    df = pd.DataFrame(
        {
            "season": [2024, 2024],
            "round": [1, 1],
            "driver_id": ["d1", "d2"],
            "status": ["Finished", "Collision"],
        }
    )
    out = derive_incidents_from_status(df)
    assert list(out["dnf_bool"]) == [False, True]


def test_derive_output_columns() -> None:
    df = pd.DataFrame(
        {
            "season": [2024],
            "round": [2],
            "driver_id": ["x"],
            "status": ["Retired"],
        }
    )
    out = derive_incidents_from_status(df)
    assert list(out.columns) == ["season", "round",
                                 "driver_id", "dnf_bool", "sc_laps"]
    assert pd.isna(out["sc_laps"].iloc[0])
