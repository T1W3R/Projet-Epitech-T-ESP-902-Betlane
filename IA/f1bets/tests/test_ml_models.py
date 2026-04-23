from unittest.mock import patch

import numpy as np
import pandas as pd
import pytest
from joblib import load
from sklearn.linear_model import LogisticRegression

from f1bets.config import ADVANCED_DIR, REGRESSION_DIR
from f1bets.constants import F1_POSITION_POINTS, FEATURE_COLUMNS
from f1bets.modeling.common import align_X_to_model, build_features
from f1bets.modeling.evaluate import compute_shap_local
from f1bets.modeling.evaluate import (
    accuracy_at_threshold,
    baseline_start_podium_proba,
    baseline_start_top10_proba,
)
from f1bets.modeling.position_distribution import (
    batch_position_distributions,
    calibrate_win_temperature,
    distribution_from_rank_and_probs,
    mean_nll_winners,
    normalize_positive_vector,
    softmax_win_probabilities,
)
from f1bets.modeling.race_strategy import build_race_strategy_block
from f1bets.reco.hybrid import (
    compute_advanced_ev_scores,
    compute_advanced_hybrid_scores,
    compute_hybrid_scores,
)
from f1bets.reco.popular import compute_basic_scores


@pytest.mark.skipif(not (ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib").exists(), reason="LGBM Podium model missing")
def test_lgbm_podium_model_exists():
    model_path = ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib"
    assert model_path.exists(), f"Model not found at {model_path}"

    model = load(model_path)
    assert model is not None


@pytest.mark.skipif(not (ADVANCED_DIR / "top10" / "lgbm" / "lgbm_cal.joblib").exists(), reason="LGBM Top10 model missing")
def test_lgbm_top10_model_exists():
    model_path = ADVANCED_DIR / "top10" / "lgbm" / "lgbm_cal.joblib"
    assert model_path.exists(), f"Model not found at {model_path}"

    model = load(model_path)
    assert model is not None


@pytest.mark.skipif(not (ADVANCED_DIR / "podium" / "xgb" / "xgb_cal.joblib").exists(), reason="XGB Podium model missing")
def test_xgb_podium_model_exists():
    model_path = ADVANCED_DIR / "podium" / "xgb" / "xgb_cal.joblib"
    assert model_path.exists(), f"Model not found at {model_path}"

    model = load(model_path)
    assert model is not None


@pytest.mark.skipif(not (ADVANCED_DIR / "top10" / "xgb" / "xgb_cal.joblib").exists(), reason="XGB Top10 model missing")
def test_xgb_top10_model_exists():
    model_path = ADVANCED_DIR / "top10" / "xgb" / "xgb_cal.joblib"
    assert model_path.exists(), f"Model not found at {model_path}"

    model = load(model_path)
    assert model is not None


@pytest.mark.skipif(not (ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib").exists(), reason="LGBM Podium model missing")
def test_model_prediction_shape():
    from f1bets.config import PROCESSED_DIR
    from f1bets.utils.io import read_parquet

    model_path = ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib"
    model = load(model_path)

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df.head(10))
    X = align_X_to_model(model, X)

    predictions = model.predict_proba(X)
    assert predictions.shape[1] == 2, "Expected binary classification output"


def test_model_prediction_shape_with_mocked_load_and_parquet() -> None:
    """Pas de joblib ni train.parquet sur disque : mock load + read_parquet."""
    import f1bets.utils.io as io

    df_in = pd.DataFrame({"grid": [1, 2], "qual_pos": [2, 1]})
    X = build_features(df_in)
    clf = LogisticRegression(max_iter=300)
    clf.fit(X, [0, 1])
    df_parquet = df_in.assign(target_podium=[0, 1], target_top10=[1, 1])

    with patch("joblib.load", return_value=clf):
        with patch.object(io, "read_parquet", return_value=df_parquet):
            import joblib

            model = joblib.load("ignored_path.joblib")
            loaded_df = io.read_parquet("ignored.parquet")
            Xb = build_features(loaded_df.head(10))
            Xa = align_X_to_model(model, Xb)
            proba = model.predict_proba(Xa)
            assert proba.shape == (2, 2)


def test_build_features_fills_missing_columns():
    df = pd.DataFrame({"grid": [1, 2], "qual_pos": [1, 2]})
    X = build_features(df)
    assert list(X.columns) == list(FEATURE_COLUMNS)
    assert len(X) == 2


def test_position_distribution_sums_to_one():
    dist = distribution_from_rank_and_probs(
        5.0, temperature=2.0, p_podium=0.2, p_top10=0.5)
    s = sum(dist.values())
    assert abs(s - 1.0) < 1e-5
    p123 = dist.get("P1", 0) + dist.get("P2", 0) + dist.get("P3", 0)
    assert 0 <= p123 <= 1


def test_batch_position_distributions():
    scores = np.array([3.0, 1.0, 2.0])
    pp = np.array([0.4, 0.1, 0.2])
    pt = np.array([0.7, 0.5, 0.6])
    out = batch_position_distributions(
        scores, temperature=2.0, p_podium=pp, p_top10=pt)
    assert len(out) == 3
    for d in out:
        assert abs(sum(d.values()) - 1.0) < 1e-5


def test_reco_basic_hybrid_advanced_consistency():
    sub = pd.DataFrame({"driver_id": ["a", "b"]})
    p_podium = np.array([0.5, 0.2])
    p_top10 = np.array([0.8, 0.5])
    p_dnf = np.array([0.1, 0.05])
    b = compute_basic_scores(sub, p_podium, p_top10, p_dnf=p_dnf)
    h = compute_hybrid_scores(sub, p_podium, p_top10, p_dnf=p_dnf)
    dists = batch_position_distributions(
        np.array([2.0, 1.0]), temperature=2.0, p_podium=p_podium, p_top10=p_top10
    )
    adv = compute_advanced_ev_scores(sub, dists, p_dnf)
    assert len(b) == 2 and len(h) == 2 and len(adv) == 2
    ah = compute_advanced_hybrid_scores(
        sub,
        p_podium,
        p_top10,
        p_dnf=p_dnf,
        position_distributions=dists,
    )
    assert "score" in ah.columns


def test_f1_position_points_length():
    assert len(F1_POSITION_POINTS) == 20


def test_softmax_win_probabilities_sums_to_one():
    w = softmax_win_probabilities(np.array([1.0, 2.0, 0.0]), temperature=1.0)
    assert abs(w.sum() - 1.0) < 1e-6
    assert w[1] > w[0] > w[2]


def test_normalize_positive_vector():
    v = normalize_positive_vector(np.array([0.0, 2.0, 2.0]))
    assert abs(v.sum() - 1.0) < 1e-6
    assert abs(v[1] - v[2]) < 1e-9


def test_calibrate_win_temperature_improves_vs_flat_softmax():
    groups = [np.array([2.0, 1.0, 0.0]), np.array([0.0, 3.0, 1.0])]
    winners = [0, 1]
    t = calibrate_win_temperature(groups, winners, grid=30)
    nll_high_t = mean_nll_winners(groups, winners, temperature=25.0)
    nll_cal = mean_nll_winners(groups, winners, temperature=t)
    assert nll_cal <= nll_high_t + 1e-6
    assert 0.15 <= t <= 10.5


def test_baseline_start_and_accuracy():
    s = np.array([1.0, 11.0, 3.0])
    assert baseline_start_top10_proba(s)[0] == 1.0
    assert baseline_start_top10_proba(s)[1] == 0.0
    assert baseline_start_podium_proba(s)[2] == 1.0
    y = np.array([1, 0, 1])
    p = np.array([0.9, 0.2, 0.6])
    assert accuracy_at_threshold(y, p, 0.5) == 1.0


def test_build_race_strategy_block():
    drivers = [
        {
            "driver_id": "1",
            "name": "A",
            "win_prob": 0.4,
            "podium_prob": 0.5,
            "dnf_prob": 0.1,
            "position_distribution": {f"P{i}": (1.0 / 20) for i in range(1, 21)},
            "recommendation_scores": {"basic": 0.0, "hybrid": 0.0, "advanced": 1.0},
        },
        {
            "driver_id": "2",
            "name": "B",
            "win_prob": 0.1,
            "podium_prob": 0.35,
            "dnf_prob": 0.4,
            "position_distribution": {f"P{i}": (1.0 / 20) for i in range(1, 21)},
            "recommendation_scores": {"basic": 0.0, "hybrid": 0.0, "advanced": 0.5},
        },
    ]
    sub = pd.DataFrame(
        {"driver_id": ["1", "2"], "qual_pos": [5.0, 2.0]}
    )
    out = build_race_strategy_block(drivers, sub=sub, top_n=2)
    assert len(out["top_favorites"]) >= 1
    assert out["top_favorites"][0]["driver_id"] == "1"
    assert len(out["dnf_risk"]) >= 1


@pytest.mark.skipif(not (REGRESSION_DIR / "lgbm" / "lgbm_regressor.joblib").exists() and not (REGRESSION_DIR / "rf" / "rf_regressor.joblib").exists(), reason="No regression model")
def test_regression_predicts():
    from f1bets.modeling.full_prediction import predict_regression_position

    path = REGRESSION_DIR / "lgbm" / "lgbm_regressor.joblib"
    if not path.exists():
        path = REGRESSION_DIR / "rf" / "rf_regressor.joblib"
    reg = load(path)
    X = pd.DataFrame({c: [0.0] for c in FEATURE_COLUMNS})
    y = predict_regression_position(reg, X)
    assert len(y) == 1


def test_compute_shap_local_no_crash():
    from sklearn.tree import DecisionTreeClassifier

    X = pd.DataFrame({"a": [0.0, 1.0], "b": [1.0, 0.0]})
    y = np.array([0, 1])
    clf = DecisionTreeClassifier(max_depth=2, random_state=0)
    clf.fit(X, y)
    out = compute_shap_local(clf, X.iloc[[0]], top_k=2)
    assert isinstance(out, dict)
