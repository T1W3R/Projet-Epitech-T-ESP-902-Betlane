from unittest.mock import patch

import pytest

from f1bets.config import INTERIM_DIR, PROCESSED_DIR, RAW_DIR
from f1bets.pipeline.orchestrator import run_pipeline


def test_run_pipeline_clean_dispatches_to_clean_run() -> None:
    with patch("f1bets.pipeline.orchestrator.clean_run") as mock_clean:
        run_pipeline("clean")
        mock_clean.assert_called_once()


def test_run_pipeline_enrich_dispatches_to_enrich_run() -> None:
    with patch("f1bets.pipeline.orchestrator.enrich_run") as mock_enrich:
        run_pipeline("enrich")
        mock_enrich.assert_called_once()


def test_run_pipeline_features_dispatches_to_features_run() -> None:
    with patch("f1bets.pipeline.orchestrator.features_run") as mock_features:
        run_pipeline("features")
        mock_features.assert_called_once()


def test_run_pipeline_fetch_dispatches_to_fetch_run() -> None:
    with patch("f1bets.pipeline.orchestrator.fetch_run") as mock_fetch:
        run_pipeline("fetch")
        mock_fetch.assert_called_once()


def test_run_pipeline_all_dispatches_to_run_all_steps() -> None:
    with patch("f1bets.pipeline.orchestrator.run_all_steps") as mock_all:
        run_pipeline("all")
        mock_all.assert_called_once()


def test_run_pipeline_unknown_step_raises() -> None:
    with pytest.raises(ValueError, match="Unknown step"):
        run_pipeline("not_a_step")  # type: ignore[arg-type]


def test_raw_data_exists():
    assert (RAW_DIR / "results.csv").exists()
    assert (RAW_DIR / "races.csv").exists()
    assert (RAW_DIR / "qualifying.csv").exists()


def test_clean_creates_interim_files():
    run_pipeline("clean")

    assert (INTERIM_DIR / "clean_results.parquet").exists()
    assert (INTERIM_DIR / "clean_qualifying.parquet").exists()
    assert (INTERIM_DIR / "clean_races.parquet").exists()


def test_processed_data_exists():
    assert (PROCESSED_DIR / "train.parquet").exists()


def test_enrich_creates_enriched_file():
    run_pipeline("enrich")

    assert (INTERIM_DIR / "merged_enriched.parquet").exists()
