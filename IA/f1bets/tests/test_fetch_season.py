import json
import os
from pathlib import Path

import pandas as pd
import pytest

from f1bets.data.fetch_season import (
    _merge_circuits,
    _race_table_races,
    _strip_season,
    parse_qualifying_round,
    parse_results_round,
    schedule_to_races_circuits,
)
from f1bets.data.jolpica_client import JolpicaClient
from f1bets.data.schemas import assert_required_columns, check_required_columns

_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "jolpica_sample.json"


@pytest.fixture
def sample_payload() -> dict:
    with open(_FIXTURE, encoding="utf-8") as f:
        return json.load(f)


def test_race_table_races_wraps_single_dict(sample_payload: dict) -> None:
    one = sample_payload["schedule"]["MRData"]["RaceTable"]["Races"][0]
    wrapped = {"MRData": {"RaceTable": {"Races": one}}}
    out = _race_table_races(wrapped)
    assert len(out) == 1
    assert out[0]["round"] == "1"


def test_schedule_to_races_circuits_columns(sample_payload: dict) -> None:
    races = sample_payload["schedule"]["MRData"]["RaceTable"]["Races"]
    df_r, df_c = schedule_to_races_circuits(2099, races)
    assert_required_columns(df_r, "races")
    assert_required_columns(df_c, "circuits")
    assert len(df_r) == 1
    assert df_r.iloc[0]["season"] == 2099
    assert df_r.iloc[0]["circuit_id"] == "test_circuit"


def test_parse_results_and_qualifying(sample_payload: dict) -> None:
    rdf = parse_results_round(2099, 1, sample_payload["results_r1"])
    qdf = parse_qualifying_round(2099, 1, sample_payload["qualifying_r1"])
    assert_required_columns(rdf, "results")
    assert_required_columns(qdf, "qualifying")
    assert len(rdf) == 2
    assert len(qdf) == 2
    assert rdf.iloc[0]["driver_id"] == "driver_a"
    assert rdf.iloc[0]["position"] == 1
    assert qdf.iloc[0]["qual_pos"] == 1


def test_strip_season_and_merge_circuits() -> None:
    df = pd.DataFrame(
        {
            "season": [2023, 2024, 2024],
            "round": [1, 1, 2],
            "driver_id": ["a", "b", "c"],
        }
    )
    out = _strip_season(df, 2024)
    assert len(out) == 1
    assert int(out.iloc[0]["season"]) == 2023

    ex = pd.DataFrame(
        {
            "circuit_id": ["1"],
            "name": ["Old"],
            "country": ["X"],
        }
    )
    new = pd.DataFrame(
        {
            "circuit_id": ["1", "2"],
            "name": ["Old", "New"],
            "country": ["X", "Y"],
        }
    )
    m = _merge_circuits(ex, new)
    assert len(m) == 2


@pytest.mark.integration
def test_jolpica_live_results_smoke() -> None:
    if os.environ.get("F1BETS_NETWORK_TEST") != "1":
        pytest.skip("export F1BETS_NETWORK_TEST=1 pour activer")
    client = JolpicaClient(max_retries=3, request_delay_s=0.1)
    data = client.get_json("2024/1/results.json", {"limit": 5})
    races = _race_table_races(data)
    assert len(races) >= 1
    df = parse_results_round(2024, 1, data)
    assert check_required_columns(df, "results")
    assert len(df) >= 1
