"""Tests pour f1bets.pipeline.validation."""

import logging

import pandas as pd

from f1bets.pipeline.validation import (
    validate_data,
    validate_data_quality,
    validate_schema,
    validate_uniqueness,
)


def test_validate_data_quality_empty() -> None:
    ok, errs = validate_data_quality(pd.DataFrame(), "t")
    assert ok == False  # noqa: E712
    assert any("empty" in e.lower() for e in errs)


def test_validate_data_quality_high_null_rate() -> None:
    df = pd.DataFrame({"a": [1.0, None, None, None]})
    ok, errs = validate_data_quality(df, "t")
    assert ok == False  # noqa: E712
    assert any("null" in e.lower() for e in errs)


def test_validate_data_quality_ok() -> None:
    df = pd.DataFrame({"a": [1.0, 2.0, 3.0], "b": [1, 2, 3]})
    ok, errs = validate_data_quality(df, "t")
    assert ok == True  # noqa: E712
    assert errs == []


def test_validate_schema_missing() -> None:
    df = pd.DataFrame({"a": [1]})
    ok, errs = validate_schema(df, ["a", "b"])
    assert ok == False  # noqa: E712
    assert any("Missing" in e for e in errs)


def test_validate_schema_ok() -> None:
    df = pd.DataFrame({"a": [1], "b": [2]})
    ok, errs = validate_schema(df, ["a", "b"])
    assert ok == True  # noqa: E712


def test_validate_uniqueness_empty_cols() -> None:
    ok, dups = validate_uniqueness(pd.DataFrame({"a": [1, 1]}), [])
    assert ok == True  # noqa: E712
    assert dups == 0


def test_validate_uniqueness_with_duplicates() -> None:
    df = pd.DataFrame({"id": [1, 1, 2]})
    ok, dups = validate_uniqueness(df, ["id"])
    assert ok == False  # noqa: E712
    assert dups == 1


def test_validate_uniqueness_unique() -> None:
    df = pd.DataFrame({"id": [1, 2, 3]})
    ok, dups = validate_uniqueness(df, ["id"])
    assert ok == True  # noqa: E712


def test_validate_data_combined(caplog) -> None:
    caplog.set_level(logging.ERROR)
    df = pd.DataFrame({"x": [1.0, 2.0]})
    assert validate_data(df, "ok_table", required_cols=["x"], unique_cols=["x"]) == True  # noqa: E712


def test_validate_data_fails_quality(caplog) -> None:
    caplog.set_level(logging.ERROR)
    df = pd.DataFrame()
    assert validate_data(df, "bad") == False  # noqa: E712
