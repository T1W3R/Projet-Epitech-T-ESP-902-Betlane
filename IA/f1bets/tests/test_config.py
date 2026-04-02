"""Tests pour f1bets.config."""

from pathlib import Path

import f1bets.config as cfg
from f1bets.config import ensure_directories


def _patch_data_and_models_dirs(tmp_path: Path, monkeypatch) -> None:
    raw = tmp_path / "raw"
    interim = tmp_path / "interim"
    processed = tmp_path / "processed"
    models = tmp_path / "models"
    monkeypatch.setattr(cfg, "RAW_DIR", raw)
    monkeypatch.setattr(cfg, "INTERIM_DIR", interim)
    monkeypatch.setattr(cfg, "PROCESSED_DIR", processed)
    monkeypatch.setattr(cfg, "MODELS_DIR", models)
    monkeypatch.setattr(cfg, "BASELINES_DIR", models / "baselines")
    monkeypatch.setattr(cfg, "TIMESERIES_DIR", models / "timeseries")
    monkeypatch.setattr(cfg, "REGRESSION_DIR", models / "regression")
    monkeypatch.setattr(cfg, "ADVANCED_DIR", models / "advanced")
    monkeypatch.setattr(cfg, "RANKING_DIR", models / "ranking")
    monkeypatch.setattr(cfg, "SPRINT_MODELS_DIR", models / "sprint")
    monkeypatch.setattr(cfg, "SENTIMENT_DIR", models / "sentiment")
    monkeypatch.setattr(cfg, "SENTIMENT_CACHE_DIR",
                        models / "sentiment" / "cache")


def test_path_constants_are_paths() -> None:
    assert isinstance(cfg.PROJECT_DIR, Path)
    assert isinstance(cfg.DATA_DIR, Path)
    assert isinstance(cfg.RAW_DIR, Path)
    assert isinstance(cfg.INTERIM_DIR, Path)
    assert isinstance(cfg.PROCESSED_DIR, Path)
    assert isinstance(cfg.MODELS_DIR, Path)


def test_ensure_directories_creates_all(tmp_path: Path, monkeypatch) -> None:
    _patch_data_and_models_dirs(tmp_path, monkeypatch)
    ensure_directories()
    assert cfg.RAW_DIR.is_dir()
    assert cfg.INTERIM_DIR.is_dir()
    assert cfg.PROCESSED_DIR.is_dir()
    assert (cfg.MODELS_DIR / "baselines").is_dir()
    assert (cfg.MODELS_DIR / "backtest").is_dir()
    assert cfg.SENTIMENT_CACHE_DIR.is_dir()


def test_ensure_directories_idempotent(tmp_path: Path, monkeypatch) -> None:
    _patch_data_and_models_dirs(tmp_path, monkeypatch)
    ensure_directories()
    ensure_directories()
    assert cfg.RAW_DIR.is_dir()
