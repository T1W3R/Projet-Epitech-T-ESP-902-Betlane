"""Tests pour f1bets.data.features."""

import pandas as pd
import pytest

from f1bets.data.features import (
    _append_sprint_features,
    _numeric_dnf,
    add_championship_features,
    add_circuit_perf_driver,
    add_circuit_type,
    add_driver_aggression,
    add_driver_consistency,
    add_grid_to_position_ratio,
    add_interaction_features,
    add_pitstop_avg,
    add_qual_delta,
    add_rolling_forms,
    add_season_progress,
    add_targets,
    add_team_dominance,
    add_team_reliability,
    add_tire_degradation_proxy,
    add_weather_risk,
    sort_key,
)


def _base_df(n: int = 6) -> pd.DataFrame:
    rows = []
    for i in range(n):
        rows.append(
            {
                "season": 2024,
                "round": 1 + (i // 2),
                "driver_id": f"d{i % 3 + 1}",
                "constructor_id": "c1" if i % 2 == 0 else "c2",
                "circuit_id": "monaco" if i < 3 else "monza",
                "grid": (i % 10) + 1,
                "qual_pos": (i % 10) + 1,
                "position": min((i % 15) + 1, 15),
                "points": float(25 - i),
                "status": "Finished" if i % 4 else "Accident",
                "rain_bool": i % 2,
                "pitstops": 2,
                "dnf_bool": i % 5 == 0,
            }
        )
    return pd.DataFrame(rows)


def test_add_targets_podium_top10_dnf() -> None:
    df = pd.DataFrame(
        {
            "position": [1, 3, 10, 15],
            "dnf_bool": [False, False, True, False],
        }
    )
    out = add_targets(df)
    assert out["target_podium"].tolist() == [1, 1, 0, 0]
    assert out["target_top10"].tolist() == [1, 1, 1, 0]
    assert out["target_dnf"].tolist() == [0, 0, 1, 0]


def test_add_targets_no_dnf_column() -> None:
    df = pd.DataFrame({"position": [1, 2]})
    out = add_targets(df)
    assert out["target_dnf"].tolist() == [0, 0]


def test_add_rolling_forms_no_future_leak() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a", "a", "a"],
            "constructor_id": ["t", "t", "t"],
            "season": [2024, 2024, 2024],
            "round": [1, 2, 3],
            "points": [10.0, 8.0, 6.0],
        }
    )
    out = add_rolling_forms(df)
    assert pd.isna(out.loc[out["round"] == 1, "driver_form_3"].iloc[0])


def test_add_qual_delta() -> None:
    df = pd.DataFrame({"qual_pos": [2, 3], "grid": [1, 5]})
    out = add_qual_delta(df)
    assert int(out["qual_delta"].iloc[0]) == 1
    assert int(out["qual_delta"].iloc[1]) == -2


def test_add_circuit_type_monaco_monza_other() -> None:
    # bahrain est dans high_speed_circuits -> type 2 ; "hungaroring" -> type 1 (defaut)
    df = pd.DataFrame({"circuit_id": ["monaco", "monza", "hungaroring"]})
    out = add_circuit_type(df)
    assert out["circuit_type"].tolist() == [0, 2, 1]


def test_add_weather_risk_creates_rain() -> None:
    df = pd.DataFrame({"a": [1]})
    out = add_weather_risk(df)
    assert out["weather_risk"].iloc[0] == 0


def test_add_weather_risk_existing() -> None:
    df = pd.DataFrame({"rain_bool": [1, 0]})
    out = add_weather_risk(df)
    assert out["weather_risk"].tolist() == [1, 0]


def test_add_team_reliability_rolling() -> None:
    df = _base_df(12)
    out = add_team_reliability(df)
    assert "team_reliability" in out.columns
    assert out["team_reliability"].notna().all()


def test_add_driver_aggression_detects_accident() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a"] * 5,
            "constructor_id": ["t"] * 5,
            "season": [2024] * 5,
            "round": [1, 2, 3, 4, 5],
            "status": ["Finished", "Accident", "Finished", "Collision", "Finished"],
            "points": [1.0] * 5,
        }
    )
    out = add_driver_aggression(df)
    assert out["driver_aggression"].iloc[-1] >= 0.0


def test_add_pitstop_avg() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a"] * 4,
            "constructor_id": ["t"] * 4,
            "season": [2024] * 4,
            "round": [1, 2, 3, 4],
            "pitstops": [1, 2, 3, 2],
            "points": [0.0] * 4,
        }
    )
    out = add_pitstop_avg(df)
    assert out["pitstop_avg"].iloc[-1] > 0


def test_add_championship_features() -> None:
    df = pd.DataFrame(
        {
            "season": [2024, 2024, 2024, 2024],
            "round": [1, 1, 2, 2],
            "driver_id": ["a", "b", "a", "b"],
            "points": [10.0, 5.0, 8.0, 6.0],
        }
    )
    out = add_championship_features(df)
    assert "points_cumul_season" in out.columns
    assert "championship_position" in out.columns


def test_add_grid_to_position_ratio() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a"] * 3,
            "constructor_id": ["t"] * 3,
            "season": [2024] * 3,
            "round": [1, 2, 3],
            "grid": [2, 2, 2],
            "position": [1, 2, 4],
            "points": [0.0] * 3,
        }
    )
    out = add_grid_to_position_ratio(df)
    assert (out["grid_to_position_ratio"] > 0).all()


def test_add_tire_degradation_proxy() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a"] * 4,
            "constructor_id": ["t"] * 4,
            "season": [2024] * 4,
            "round": [1, 2, 3, 4],
            "grid": [1, 1, 1, 1],
            "position": [1, 2, 3, 4],
            "points": [0.0] * 4,
        }
    )
    out = add_tire_degradation_proxy(df)
    assert "tire_degradation_proxy" in out.columns


def test_add_interaction_features() -> None:
    df = pd.DataFrame(
        {
            "driver_form_3": [1.0, 2.0],
            "circuit_perf_driver": [0.5, 1.0],
            "team_form_3": [1.0, 1.0],
            "circuit_type": [1, 2],
        }
    )
    out = add_interaction_features(df)
    assert out["driver_circuit_interaction"].iloc[0] == pytest.approx(0.5)
    assert out["team_circuit_interaction"].iloc[1] == pytest.approx(2.0)


def test_add_season_progress() -> None:
    df = pd.DataFrame({"season": [2024, 2024], "round": [1, 10]})
    out = add_season_progress(df)
    assert out["season_progress"].iloc[-1] == pytest.approx(10.0 / 10.0)


def test_numeric_dnf_from_column() -> None:
    df = pd.DataFrame({"dnf_bool": [True, False, None]})
    s = _numeric_dnf(df)
    assert s.iloc[0] == 1.0
    assert s.iloc[1] == 0.0


def test_numeric_dnf_missing_column() -> None:
    df = pd.DataFrame({"x": [1, 2]})
    s = _numeric_dnf(df)
    assert (s == 0.0).all()


def test_add_team_dominance() -> None:
    df = pd.DataFrame(
        {
            "season": [2024, 2024, 2024, 2024],
            "round": [1, 1, 1, 1],
            "constructor_id": ["c1", "c1", "c2", "c2"],
            "points": [25.0, 18.0, 10.0, 8.0],
        }
    )
    out = add_team_dominance(df)
    assert (out["team_dominance"] > 0).all()
    assert (out["team_dominance"] <= 100).all()


def test_add_driver_consistency() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a"] * 5,
            "season": [2024] * 5,
            "round": [1, 2, 3, 4, 5],
            "position": [1, 5, 2, 8, 3],
        }
    )
    out = add_driver_consistency(df)
    assert out["driver_consistency"].notna().iloc[-1]


def test_add_circuit_perf_driver() -> None:
    df = pd.DataFrame(
        {
            "driver_id": ["a", "a", "a"],
            "circuit_id": ["m", "m", "m"],
            "season": [2024, 2024, 2024],
            "round": [1, 2, 3],
            "position": [5, 4, 3],
        }
    )
    out = add_circuit_perf_driver(df)
    assert pd.isna(out["circuit_perf_driver"].iloc[0])
    assert out["circuit_perf_driver"].notna().iloc[-1]


def test_sort_key() -> None:
    df = pd.DataFrame({"season": [2024, 2024], "round": [5, 12]})
    k = sort_key(df)
    assert k.iloc[0] == 202405
    assert k.iloc[1] == 202412


def test_append_sprint_features_empty_sprint() -> None:
    out = pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "driver_id": ["a"],
            "position": [1],
        }
    )
    res = _append_sprint_features(out, None)
    assert res["sprint_form_3"].iloc[0] == 0.0
    assert res["sprint_grid"].iloc[0] == 0.0


def test_team_reliability_empty_df() -> None:
    df = pd.DataFrame(
        columns=[
            "season",
            "round",
            "driver_id",
            "constructor_id",
            "grid",
            "position",
            "points",
            "status",
        ]
    )
    out = add_team_reliability(df)
    assert "team_reliability" in out.columns
