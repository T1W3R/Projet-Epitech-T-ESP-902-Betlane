import math

import numpy as np

from f1bets.modeling.backtest import (
    MIN_SPEARMAN_N,
    spearman_neg_proba_vs_position,
)


def test_spearman_high_proba_matches_low_position_positive_rho():
    n = 8
    p = np.linspace(0.9, 0.1, n)
    pos = np.arange(1, n + 1, dtype=float)
    rho, n_valid = spearman_neg_proba_vs_position(p, pos, min_n=3)
    assert n_valid == n
    assert rho > 0.9


def test_spearman_ignores_nan_positions():
    p = np.array([0.9, 0.5, 0.1, 0.3], dtype=float)
    pos = np.array([1.0, 2.0, np.nan, 4.0])
    rho, n_valid = spearman_neg_proba_vs_position(p, pos, min_n=3)
    assert n_valid == 3
    assert math.isfinite(rho)


def test_spearman_too_few_points_returns_nan():
    p = np.array([0.8, 0.2], dtype=float)
    pos = np.array([1.0, 2.0])
    rho, n_valid = spearman_neg_proba_vs_position(
        p, pos, min_n=MIN_SPEARMAN_N
    )
    assert n_valid == 2
    assert math.isnan(rho)


def test_spearman_constant_positions_returns_nan():
    p = np.array([0.3, 0.6, 0.2, 0.9], dtype=float)
    pos = np.array([5.0, 5.0, 5.0, 5.0])
    rho, n_valid = spearman_neg_proba_vs_position(p, pos, min_n=3)
    assert n_valid == 4
    assert math.isnan(rho)


def test_spearman_constant_proba_returns_nan():
    p = np.full(5, 0.5)
    pos = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
    rho, n_valid = spearman_neg_proba_vs_position(p, pos, min_n=3)
    assert n_valid == 5
    assert math.isnan(rho)
