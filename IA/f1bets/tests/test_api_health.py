"""Sondes /health et /health/ready."""

from fastapi.testclient import TestClient

from f1bets.api.main import app


def test_health_ok() -> None:
    with TestClient(app) as client:
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json() == {"status": "ok"}


def test_health_ready_has_ml_readiness() -> None:
    with TestClient(app) as client:
        r = client.get("/health/ready")
        assert r.status_code in (200, 503)
        body = r.json()
        assert "ready_for_predict" in body
        assert "train_parquet" in body
        assert "classifiers" in body
