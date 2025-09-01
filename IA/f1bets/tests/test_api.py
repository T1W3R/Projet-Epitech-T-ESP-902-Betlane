import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from f1bets.api.main import app


class DummyModel:
    def __init__(self, probs):
        self.probs = probs

    def predict_proba(self, X):
        n = len(X)
        p = np.array(self.probs)
        if p.ndim == 0:
            p = np.full(n, float(p))
        elif p.ndim == 1:
            if len(p) < n:
                p = np.pad(p, (0, n - len(p)), mode="edge")
            else:
                p = p[:n]
        else:
            p = p.reshape(-1)[:n]
        return np.vstack([1 - p, p]).T


def make_client_with_state(df: pd.DataFrame, p_podium, p_top10):
    app.router.on_startup = []
    app.state.train_df = df
    app.state.model_podium = DummyModel(p_podium)
    app.state.model_top10 = DummyModel(p_top10)
    return TestClient(app)


def test_health():
    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_predict_items():
    df = pd.DataFrame(
        {
            "season": [2022, 2022],
            "round": [1, 1],
            "driver_id": ["44", "1"],
            "grid": [1, 2],
            "qual_pos": [1, 2],
            "driver_form_3": [0.1, 0.2],
            "driver_form_5": [0.1, 0.3],
            "team_form_3": [0.2, 0.2],
            "team_form_5": [0.3, 0.2],
            "qual_delta": [0, 0],
            "circuit_perf_driver": [5.0, 6.0],
            "weather_risk": [0, 1],
            "constructor_id": ["T1", "T2"],
            "circuit_id": ["C1", "C1"],
            "position": [1, 2],
            "points": [25, 18],
        }
    )
    client = make_client_with_state(df, [0.7, 0.2], [0.4, 0.9])
    r = client.post("/predict", json={"season": 2022, "round": 1})
    assert r.status_code == 200
    js = r.json()
    assert len(js["items"]) == 2


def test_predict_future_with_transfers_and_new_driver():
    hist = pd.DataFrame(
        {
            "season": [2022, 2022, 2023, 2023],
            "round": [1, 2, 1, 2],
            "driver_id": ["44", "1", "44", "1"],
            "constructor_id": ["T1", "T2", "T2", "T1"],
            "grid": [1, 2, 3, 4],
            "qual_pos": [1, 2, 3, 4],
            "driver_form_3": [0.0, 0.0, 0.5, 0.6],
            "driver_form_5": [0.0, 0.0, 0.5, 0.6],
            "team_form_3": [0.0, 0.0, 0.5, 0.6],
            "team_form_5": [0.0, 0.0, 0.5, 0.6],
            "qual_delta": [0, 0, 0, 0],
            "circuit_perf_driver": [5.0, 6.0, 6.0, 5.5],
            "weather_risk": [0, 1, 0, 1],
            "circuit_id": ["C1", "C1", "C1", "C1"],
            "position": [1, 2, 3, 4],
            "points": [25, 18, 15, 12],
        }
    )
    client = make_client_with_state(hist, 0.5, 0.5)
    entries = [
        {"driver_id": "44", "constructor_id": "T3", "circuit_id": "C1",
            "grid": 2, "qual_pos": 2, "rain_bool": 0},
        {"driver_id": "1", "constructor_id": "T1", "circuit_id": "C1",
            "grid": 1, "qual_pos": 1, "rain_bool": 0},
        {"driver_id": "31", "constructor_id": "T4", "circuit_id": "C1",
            "grid": 10, "qual_pos": 10, "rain_bool": 0},
    ]
    r = client.post("/predict/future",
                    json={"season": 2025, "round": 1, "entries": entries})
    assert r.status_code == 200
    js = r.json()
    assert len(js["items"]) == 3


def test_predict_future_mixed_types_driver_id():
    hist = pd.DataFrame(
        {
            "season": [2023, 2023],
            "round": [1, 2],
            "driver_id": [44, 1],
            "constructor_id": ["T1", "T2"],
            "grid": [1, 2],
            "qual_pos": [1, 2],
            "position": [1, 2],
            "points": [25, 18],
            "circuit_id": ["C1", "C1"],
        }
    )
    client = make_client_with_state(hist, 0.5, 0.5)
    entries = [
        {"driver_id": "44", "constructor_id": "T3", "circuit_id": "C1"},
        {"driver_id": "1", "constructor_id": "T2", "circuit_id": "C1"},
    ]
    r = client.post("/predict/future",
                    json={"season": 2025, "round": 1, "entries": entries})
    assert r.status_code == 200


def test_drivers_fastf1(monkeypatch):
    class FakeSession:
        def __init__(self):
            self.drivers = {44, 1}

        def load(self):
            return None

        def get_driver(self, num):
            if num == 44:
                return {"DriverNumber": 44, "Abbreviation": "HAM", "FullName": "Lewis Hamilton"}
            return {"DriverNumber": 1, "Abbreviation": "VER", "FullName": "Max Verstappen"}

    class FakeFastF1:
        @staticmethod
        def get_session(season, round_, session):
            return FakeSession()
    import sys
    import types
    mod = types.ModuleType("fastf1")
    mod.get_session = FakeFastF1.get_session
    sys.modules["fastf1"] = mod
    client = TestClient(app)
    r = client.get(
        "/drivers", params={"source": "fastf1", "season": 2024, "round": 1})
    assert r.status_code == 200
    js = r.json()
    ids = {x["driver_id"] for x in js["items"]}
    assert ids == {"44", "1"}


def test_drivers_jolpica(monkeypatch):
    import json as _json

    class FakeResp:
        def __init__(self, payload):
            self._payload = payload

        def read(self):
            return _json.dumps(self._payload).encode("utf-8")

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False
    payload = {
        "MRData": {
            "DriverTable": {
                "Drivers": [
                    {"driverId": "44", "code": "HAM",
                        "givenName": "Lewis", "familyName": "Hamilton"},
                    {"driverId": "1", "code": "VER",
                        "givenName": "Max", "familyName": "Verstappen"}
                ]
            }
        }
    }

    def fake_urlopen(url):
        return FakeResp(payload)
    import urllib.request as _ur
    monkeypatch.setattr(_ur, "urlopen", fake_urlopen)
    client = TestClient(app)
    r = client.get(
        "/drivers", params={"source": "jolpica", "season": 2024, "round": 1})
    assert r.status_code == 200
    js = r.json()
    ids = {x["driver_id"] for x in js["items"]}
    assert ids == {"44", "1"}


def test_suggest_basic_topn_and_sort():
    df = pd.DataFrame(
        {
            "season": [2022, 2022],
            "round": [1, 1],
            "driver_id": ["44", "1"],
            "grid": [1, 2],
            "qual_pos": [1, 2],
            "driver_form_3": [0.1, 0.2],
            "driver_form_5": [0.1, 0.3],
            "team_form_3": [0.2, 0.2],
            "team_form_5": [0.3, 0.2],
            "qual_delta": [0, 0],
            "circuit_perf_driver": [5.0, 6.0],
            "weather_risk": [0, 1],
        }
    )
    client = make_client_with_state(df, [0.8, 0.1], [0.4, 0.5])
    r = client.post(
        "/suggest/basic",
        json={"friend_group_id": "g1", "season": 2022, "round": 1, "top_n": 1},
    )
    assert r.status_code == 200
    js = r.json()
    assert len(js["items"]) == 1
    assert js["items"][0]["driver_id"] in {"44", "1"}


def test_suggest_hybrid_ranking():
    df = pd.DataFrame(
        {
            "season": [2022, 2022],
            "round": [1, 1],
            "driver_id": ["44", "1"],
            "grid": [1, 2],
            "qual_pos": [1, 2],
            "driver_form_3": [0.1, 0.2],
            "driver_form_5": [0.1, 0.3],
            "team_form_3": [0.2, 0.2],
            "team_form_5": [0.3, 0.2],
            "qual_delta": [0, 0],
            "circuit_perf_driver": [5.0, 6.0],
            "weather_risk": [0, 1],
        }
    )
    client = make_client_with_state(df, [0.5, 0.6], [0.9, 0.2])
    r = client.post(
        "/suggest/hybrid",
        json={"user_id": "u1", "season": 2022, "round": 1, "top_n": 2},
    )
    assert r.status_code == 200
    js = r.json()
    assert len(js["items"]) == 2


def test_predict_404_when_unknown_gp():
    df = pd.DataFrame(
        {
            "season": [2021],
            "round": [3],
            "driver_id": ["44"],
            "grid": [1],
            "qual_pos": [1],
            "driver_form_3": [0.1],
            "driver_form_5": [0.1],
            "team_form_3": [0.2],
            "team_form_5": [0.3],
            "qual_delta": [0],
            "circuit_perf_driver": [5.0],
            "weather_risk": [0],
        }
    )
    client = make_client_with_state(df, 0.5, 0.5)
    r = client.post("/predict", json={"season": 2022, "round": 1})
    assert r.status_code == 404
