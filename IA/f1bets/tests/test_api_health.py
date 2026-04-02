"""Sondes /health et /health/ready."""

from fastapi.testclient import TestClient

from f1bets.api.main import app


def test_health_ready_503_when_ml_readiness_none() -> None:
    with TestClient(app) as client:
        backup = getattr(app.state, "ml_readiness", None)
        try:
            app.state.ml_readiness = None
            r = client.get("/health/ready")
            assert r.status_code == 503
            body = r.json()
            assert body.get("ready") is False or "detail" in body
        finally:
            app.state.ml_readiness = backup


def test_health_ready_503_when_not_ready_for_predict() -> None:
    with TestClient(app) as client:
        backup = getattr(app.state, "ml_readiness", None)
        try:
            app.state.ml_readiness = {
                "ready_for_predict": False,
                "train_parquet": {"path": "x"},
                "classifiers": {},
            }
            r = client.get("/health/ready")
            assert r.status_code == 503
            body = r.json()
            assert body.get("ready_for_predict") is False
        finally:
            app.state.ml_readiness = backup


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
