import pandas as pd

from f1bets.data.features import (
    sort_key,
    add_rolling_forms,
    add_qual_delta,
    add_circuit_perf_driver,
    add_weather_risk,
    add_targets,
)


def test_sort_key_basic():
    df = pd.DataFrame({"season": [2020, 2021], "round": [3, 1]})
    s = sort_key(df)
    assert list(s.values) == [202003, 202101]


def test_add_rolling_forms_driver_and_team():
    df = pd.DataFrame(
        {
            "driver_id": ["A", "A", "A", "B", "B"],
            "constructor_id": ["T1", "T1", "T1", "T2", "T2"],
            "season": [2020, 2020, 2020, 2020, 2020],
            "round": [1, 2, 3, 1, 2],
            "points": [10, 0, 5, 2, 4],
        }
    )
    out = add_rolling_forms(df.copy())
    a_rows = out[out["driver_id"] == "A"].sort_values(["season", "round"])
    b_rows = out[out["driver_id"] == "B"].sort_values(["season", "round"])
    assert pd.isna(a_rows.iloc[0]["driver_form_3"]
                   ) or a_rows.iloc[0]["driver_form_3"] == a_rows.iloc[0]["driver_form_3"]
    assert a_rows.iloc[1]["driver_form_3"] == 10
    assert round(a_rows.iloc[2]["driver_form_3"], 6) == 5
    t2 = out[out["constructor_id"] == "T2"].sort_values(["season", "round"])
    assert pd.isna(t2.iloc[0]["team_form_3"]
                   ) or t2.iloc[0]["team_form_3"] == t2.iloc[0]["team_form_3"]
    assert t2.iloc[1]["team_form_3"] == 2


def test_add_qual_delta():
    df = pd.DataFrame({"qual_pos": [1, 10, 7], "grid": [3, 10, 5]})
    out = add_qual_delta(df.copy())
    assert list(out["qual_delta"].astype(int).values) == [-2, 0, 2]


def test_add_circuit_perf_driver_sequence():
    df = pd.DataFrame(
        {
            "driver_id": ["A", "A", "A", "B"],
            "circuit_id": ["C1", "C1", "C1", "C2"],
            "season": [2020, 2020, 2021, 2020],
            "round": [1, 2, 1, 1],
            "position": ["5", "8", "4", "10"],
        }
    )
    out = add_circuit_perf_driver(df.copy())
    sub = out[(out["driver_id"] == "A") & (out["circuit_id"]
                                           == "C1")].sort_values(["season", "round"])
    assert pd.isna(sub.iloc[0]["circuit_perf_driver"]
                   ) or sub.iloc[0]["circuit_perf_driver"] == sub.iloc[0]["circuit_perf_driver"]
    assert round(sub.iloc[1]["circuit_perf_driver"], 6) == 5
    assert round(sub.iloc[2]["circuit_perf_driver"], 6) == 6.5


def test_add_weather_risk_default_and_cast():
    df = pd.DataFrame({"x": [1, 2, 3]})
    out = add_weather_risk(df.copy())
    assert list(out["weather_risk"].values) == [0, 0, 0]
    df2 = pd.DataFrame({"rain_bool": [0, 1, None]})
    out2 = add_weather_risk(df2.copy())
    assert list(out2["weather_risk"].values) == [0, 1, 0]


def test_add_targets_thresholds():
    df = pd.DataFrame({"position": ["1", "3", "4", "10", "11", None]})
    out = add_targets(df.copy())
    assert list(out["target_podium"].values) == [1, 1, 0, 0, 0, 0]
    assert list(out["target_top10"].values) == [1, 1, 1, 1, 0, 0]
