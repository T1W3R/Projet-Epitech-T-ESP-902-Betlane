"""Tests pour StackedProbaClassifier."""

from f1bets.modeling.ensemble import StackedProbaClassifier
import numpy as np
import pandas as pd
import pytest
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier

pytest.importorskip("lightgbm")


@pytest.fixture
def fitted_stack() -> StackedProbaClassifier:
    X = pd.DataFrame(
        {
            "f0": [0.0, 1.0, 0.0, 1.0, 0.0, 1.0],
            "f1": [1.0, 0.0, 1.0, 0.0, 1.0, 0.0],
        }
    )
    y = np.array([0, 1, 0, 1, 0, 1])
    lgbm = DecisionTreeClassifier(max_depth=2, random_state=0)
    xgb = DecisionTreeClassifier(max_depth=2, random_state=1)
    lgbm.fit(X, y)
    xgb.fit(X, y)
    Z = np.column_stack([lgbm.predict_proba(X)[:, 1],
                        xgb.predict_proba(X)[:, 1]])
    meta = LogisticRegression(max_iter=200, random_state=0)
    meta.fit(Z, y)
    return StackedProbaClassifier(lgbm, xgb, meta, calibrator=None)


def test_predict_proba_shape(fitted_stack: StackedProbaClassifier) -> None:
    X = pd.DataFrame({"f0": [0.5], "f1": [0.5]})
    p = fitted_stack.predict_proba(X)
    assert p.shape == (1, 2)
    assert abs(p.sum() - 1.0) < 1e-5


def test_classes(fitted_stack: StackedProbaClassifier) -> None:
    assert set(fitted_stack.classes_.tolist()) <= {0, 1}


def test_n_features_in_matches_lgbm(fitted_stack: StackedProbaClassifier) -> None:
    assert fitted_stack.n_features_in_ == int(fitted_stack.lgbm.n_features_in_)


def test_with_calibrator() -> None:
    X = pd.DataFrame({"f0": [0.0, 1.0, 0.0, 1.0], "f1": [1.0, 0.0, 1.0, 0.0]})
    y = np.array([0, 1, 0, 1])
    lgbm = DecisionTreeClassifier(max_depth=2, random_state=0)
    xgb = DecisionTreeClassifier(max_depth=2, random_state=1)
    lgbm.fit(X, y)
    xgb.fit(X, y)
    Z = np.column_stack([lgbm.predict_proba(X)[:, 1],
                        xgb.predict_proba(X)[:, 1]])
    Z_df = pd.DataFrame(Z)
    cal = CalibratedClassifierCV(LogisticRegression(max_iter=200), cv=2)
    cal.fit(Z_df, y)
    meta = LogisticRegression(max_iter=200)
    meta.fit(Z, y)
    model = StackedProbaClassifier(lgbm, xgb, meta, calibrator=cal)
    p = model.predict_proba(X)
    assert p.shape == (4, 2)
