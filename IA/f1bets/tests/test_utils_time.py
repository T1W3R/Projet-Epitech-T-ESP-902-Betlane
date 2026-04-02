"""Tests pour f1bets.utils.time."""

import math

import pytest

from f1bets.utils.time import parse_lap_time_to_seconds


def test_parse_min_sec() -> None:
    assert parse_lap_time_to_seconds(
        "1:23.456") == pytest.approx(60.0 + 23.456)


def test_parse_hour_min_sec() -> None:
    assert parse_lap_time_to_seconds(
        "1:02:30.5") == pytest.approx(3600.0 + 120.0 + 30.5)


def test_parse_numeric_string() -> None:
    assert parse_lap_time_to_seconds("90.5") == pytest.approx(90.5)


def test_parse_none_is_nan() -> None:
    assert math.isnan(parse_lap_time_to_seconds(None))


def test_parse_empty_is_nan() -> None:
    assert math.isnan(parse_lap_time_to_seconds(""))


def test_parse_sentinel_strings_are_nan() -> None:
    for s in ("nan", "NaN", "none", "null", "na", "n/a", "\\N"):
        assert math.isnan(parse_lap_time_to_seconds(s))


def test_parse_invalid_is_nan() -> None:
    assert math.isnan(parse_lap_time_to_seconds("abc"))


def test_parse_whitespace_trimmed() -> None:
    assert parse_lap_time_to_seconds("  1:00.0  ") == pytest.approx(60.0)
