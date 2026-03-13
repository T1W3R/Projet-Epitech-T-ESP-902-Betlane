import pytest
import numpy as np
from pathlib import Path
from joblib import load

from f1bets.config import ADVANCED_DIR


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
    from f1bets.modeling.train_lightgbm import build_features
    from f1bets.config import PROCESSED_DIR
    from f1bets.utils.io import read_parquet

    model_path = ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib"
    model = load(model_path)

    df = read_parquet(PROCESSED_DIR / "train.parquet")
    X = build_features(df.head(10))

    predictions = model.predict_proba(X)
    assert predictions.shape[1] == 2, "Expected binary classification output"
