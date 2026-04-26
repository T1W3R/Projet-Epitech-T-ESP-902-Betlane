"""Tests pour f1bets.modeling.evaluate."""

import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier

from f1bets.modeling.evaluate import (
    _unwrap_tree_estimator,
    accuracy_at_threshold,
    baseline_start_podium_proba,
    baseline_start_top10_proba,
    compute_metrics,
    compute_regression_metrics,
    save_metrics_csv,
)


def test_compute_metrics_binary() -> None:
    y = np.array([0, 1, 0, 1])
    p = np.array([0.1, 0.9, 0.2, 0.8])
    m = compute_metrics(y, p)
    assert "roc_auc" in m
    assert math.isfinite(m["roc_auc"])
    assert "brier" in m


def test_compute_metrics_single_class_roc_nan() -> None:
    y = np.array([0, 0, 0])
    p = np.array([0.2, 0.3, 0.1])
    m = compute_metrics(y, p)
    assert math.isnan(m["roc_auc"])


def test_compute_regression_metrics() -> None:
    y = np.array([1.0, 2.0, 3.0])
    pred = np.array([1.1, 1.9, 3.2])
    m = compute_regression_metrics(y, pred)
    assert m["mae"] < 0.5
    assert m["r2"] > 0.9


def test_baseline_top10() -> None:
    s = np.array([1.0, 10.0, 11.0])
    p = baseline_start_top10_proba(s)
    assert p.tolist() == [1.0, 1.0, 0.0]


def test_baseline_podium() -> None:
    s = np.array([2.0, 4.0])
    p = baseline_start_podium_proba(s)
    assert p.tolist() == [1.0, 0.0]


def test_accuracy_at_threshold() -> None:
    y = np.array([1, 0])
    p = np.array([0.9, 0.1])
    assert accuracy_at_threshold(y, p, 0.5) == 1.0


def test_accuracy_empty() -> None:
    assert math.isnan(accuracy_at_threshold(np.array([]), np.array([])))


def test_save_metrics_csv_write_and_append(tmp_path: Path) -> None:
    p = tmp_path / "m.csv"
    save_metrics_csv({"a": 1, "b": 2}, p)
    save_metrics_csv({"a": 3, "b": 4}, p)
    df = pd.read_csv(p)
    assert len(df) == 2


def test_unwrap_tree_estimator_plain() -> None:
    m = DecisionTreeClassifier(max_depth=2)
    m.fit(pd.DataFrame({"x": [0, 1]}), [0, 1])
    assert _unwrap_tree_estimator(m) is m


def test_unwrap_tree_estimator_calibrated() -> None:
    base = DecisionTreeClassifier(max_depth=2, random_state=0)
    X = pd.DataFrame({"x": [0.0, 1.0, 0.0, 1.0]})
    y = np.array([0, 1, 0, 1])
    cal = CalibratedClassifierCV(base, cv=2)
    cal.fit(X, y)
    unwrapped = _unwrap_tree_estimator(cal)
    assert isinstance(unwrapped, DecisionTreeClassifier)
