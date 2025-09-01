import numpy as np
import pandas as pd
from pathlib import Path

from f1bets.modeling.evaluate import (
    compute_metrics,
    plot_roc_curve,
    plot_pr_curve,
    plot_calibration_curve,
    save_metrics_csv,
)
from f1bets.modeling.train_baseline import build_features, get_target


def test_build_features_fillna_and_shape():
    df = pd.DataFrame(
        {
            "grid": [1, None],
            "qual_pos": [None, 5],
            "driver_form_3": [0.5, None],
            "driver_form_5": [None, 1.2],
            "team_form_3": [0.3, None],
            "team_form_5": [None, 0.9],
            "qual_delta": [None, -1],
            "circuit_perf_driver": [None, 7.0],
            "weather_risk": [None, 1],
            "extra": [1, 2],
        }
    )
    X = build_features(df)
    assert X.shape == (2, 9)
    assert X.isna().sum().sum() == 0
    assert X.iloc[0]["qual_pos"] == 0


def test_get_target_values_and_error():
    df = pd.DataFrame({"target_podium": [1, 0, 1], "target_top10": [1, 1, 0]})
    y_podium = get_target(df, "podium")
    y_top10 = get_target(df, "top10")
    assert list(y_podium) == [1, 0, 1]
    assert list(y_top10) == [1, 1, 0]
    try:
        get_target(df, "unknown")
        assert False
    except ValueError:
        assert True


def test_compute_metrics_keys_and_types():
    y_true = np.array([0, 1, 1, 0, 1])
    y_proba = np.array([0.1, 0.8, 0.6, 0.3, 0.9])
    m = compute_metrics(y_true, y_proba)
    assert set(["roc_auc", "pr_auc", "brier", "logloss"]).issubset(m.keys())
    assert all(isinstance(m[k], float) or np.isnan(m[k]) for k in m)


def test_plot_functions_and_save(tmp_path: Path):
    y_true = np.array([0, 1, 1, 0, 1, 0, 1, 0])
    y_proba = np.array([0.1, 0.8, 0.6, 0.3, 0.9, 0.2, 0.7, 0.4])
    roc_p = tmp_path / "roc.png"
    pr_p = tmp_path / "pr.png"
    cal_p = tmp_path / "cal.png"
    plot_roc_curve(y_true, y_proba, roc_p)
    plot_pr_curve(y_true, y_proba, pr_p)
    plot_calibration_curve(y_true, y_proba, cal_p)
    assert roc_p.exists() and roc_p.stat().st_size > 0
    assert pr_p.exists() and pr_p.stat().st_size > 0
    assert cal_p.exists() and cal_p.stat().st_size > 0


def test_save_metrics_csv_append(tmp_path: Path):
    p = tmp_path / "metrics.csv"
    save_metrics_csv({"model": "m1", "target": "podium", "roc_auc": 0.7}, p)
    save_metrics_csv({"model": "m2", "target": "top10", "roc_auc": 0.8}, p)
    df = pd.read_csv(p)
    assert len(df) == 2
    assert set(["model", "target"]).issubset(df.columns)
