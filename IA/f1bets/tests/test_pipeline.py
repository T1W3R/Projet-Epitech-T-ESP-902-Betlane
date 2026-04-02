import pytest
from f1bets.pipeline.orchestrator import run_pipeline
from f1bets.config import RAW_DIR, INTERIM_DIR, PROCESSED_DIR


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
