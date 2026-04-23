"""Tests pour f1bets.data.schemas."""

import pandas as pd
import pytest

from f1bets.data.schemas import (
    REQUIRED_COLUMNS,
    assert_required_columns,
    check_required_columns,
)


def test_check_required_columns_ok_races() -> None:
    cols = REQUIRED_COLUMNS["races"]
    df = pd.DataFrame({c: [1] for c in cols})
    assert check_required_columns(df, "races") is True


def test_check_required_columns_missing() -> None:
    df = pd.DataFrame({"season": [2024]})
    assert check_required_columns(df, "races") is False


def test_assert_required_columns_raises() -> None:
    df = pd.DataFrame({"season": [2024]})
    with pytest.raises(ValueError, match="Missing columns"):
        assert_required_columns(df, "races")


def test_assert_required_columns_ok() -> None:
    cols = REQUIRED_COLUMNS["results"]
    df = pd.DataFrame({c: [0] for c in cols})
    assert_required_columns(df, "results")


def test_unknown_table_no_required() -> None:
    df = pd.DataFrame({"a": [1]})
    assert check_required_columns(df, "nonexistent_table") is True


def test_qualifying_schema() -> None:
    cols = REQUIRED_COLUMNS["qualifying"]
    df = pd.DataFrame({c: [None] for c in cols})
    assert check_required_columns(df, "qualifying") is True


def test_circuits_schema() -> None:
    df = pd.DataFrame({c: ["x"] for c in REQUIRED_COLUMNS["circuits"]})
    assert check_required_columns(df, "circuits") is True


def test_sprint_results_schema() -> None:
    df = pd.DataFrame({c: [0] for c in REQUIRED_COLUMNS["sprint_results"]})
    assert check_required_columns(df, "sprint_results") is True
