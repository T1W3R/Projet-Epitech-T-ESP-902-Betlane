"""
Chargement au démarrage et dépendances FastAPI (injection).
"""

from __future__ import annotations

import json
import logging
from collections.abc import Generator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Request
from joblib import load

from f1bets.config import ADVANCED_DIR, PROCESSED_DIR, RAW_DIR, REGRESSION_DIR
from f1bets.constants import FEATURE_COLUMNS
from f1bets.modeling.common import build_features

logger = logging.getLogger(__name__)

try:
    from f1bets.nlp.sentiment import F1SentimentAnalyzer

    SENTIMENT_AVAILABLE = True
except ImportError:
    F1SentimentAnalyzer = None  # type: ignore[misc, assignment]
    SENTIMENT_AVAILABLE = False

try:
    from f1bets.nlp.sentiment_collector import collect_all_sentiments
except ImportError:
    collect_all_sentiments = None  # type: ignore[assignment]


def load_features_for_gp(
    df: pd.DataFrame, season: int, round_: int
) -> tuple[pd.DataFrame, pd.DataFrame]:
    sub = df[(df["season"] == season) & (df["round"] == round_)].copy()
    if sub.empty:
        raise HTTPException(status_code=404, detail="GP introuvable")
    X = build_features(sub)
    return sub.assign(_idx=sub.index), X


def load_app_resources(app: FastAPI) -> None:
    """Initialise app.state (modèles, données, NLP)."""
    drivers_path = Path(__file__).resolve().parent.parent / "data" / "drivers.json"
    try:
        with open(drivers_path, encoding="utf-8") as f:
            app.state.driver_registry = json.load(f)
        logger.info(
            "Chargé %s pilotes depuis drivers.json",
            len(app.state.driver_registry),
        )
    except OSError as e:
        logger.warning("drivers.json introuvable (%s): %s", drivers_path, e)
        app.state.driver_registry = {}

    from f1bets.utils.io import read_parquet

    try:
        app.state.train_df = read_parquet(PROCESSED_DIR / "train.parquet")
        logger.info("%s lignes train.parquet", len(app.state.train_df))
    except Exception as e:
        logger.warning("train.parquet non chargé: %s", e)
        app.state.train_df = None

    def _load_classifier_target(target: str):
        for p in (
            ADVANCED_DIR / target / "stacking" / "stack_cal.joblib",
            ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib",
        ):
            if p.exists():
                try:
                    m = load(p)
                    logger.info("Modèle %s chargé depuis %s", target, p)
                    return m
                except OSError as e:
                    logger.warning("Échec chargement %s: %s", p, e)
        return None

    app.state.model_podium = _load_classifier_target("podium")
    app.state.model_top10 = _load_classifier_target("top10")
    app.state.model_dnf = _load_classifier_target("dnf")

    app.state.model_position = None
    for pos_path in (
        REGRESSION_DIR / "lgbm" / "lgbm_regressor.joblib",
        REGRESSION_DIR / "ensemble" / "regression_stack.joblib",
        REGRESSION_DIR / "rf" / "rf_regressor.joblib",
    ):
        if pos_path.exists():
            try:
                app.state.model_position = load(pos_path)
                logger.info("Régresseur position chargé: %s", pos_path)
                break
            except OSError as e:
                logger.warning("Échec chargement régresseur %s: %s", pos_path, e)

    try:
        from f1bets.modeling.full_prediction import load_ranker_bundle

        app.state.ranker_bundle = load_ranker_bundle()
        if app.state.ranker_bundle:
            logger.info("Ranker LGBM chargé")
    except Exception as e:
        logger.debug("Ranker non chargé: %s", e)
        app.state.ranker_bundle = None

    try:
        from f1bets.nlp.base import get_narrative_generator

        app.state.narrative_generator = get_narrative_generator(
            ollama_model="mistral"
        )
    except Exception as e:
        logger.warning("Générateur narratif non initialisé: %s", e)
        app.state.narrative_generator = None

    try:
        if SENTIMENT_AVAILABLE and F1SentimentAnalyzer is not None:
            app.state.sentiment_analyzer = F1SentimentAnalyzer(use_transformer=True)
        else:
            app.state.sentiment_analyzer = None
    except Exception as e:
        logger.warning("Analyseur de sentiment non initialisé: %s", e)
        app.state.sentiment_analyzer = None


@asynccontextmanager
async def lifespan(app: FastAPI) -> Generator[None, None, None]:
    load_app_resources(app)
    yield


def get_train_df(request: Request) -> pd.DataFrame:
    df = getattr(request.app.state, "train_df", None)
    if df is None:
        raise HTTPException(
            status_code=503, detail="Données de train non chargées"
        )
    return df


TrainDF = Annotated[pd.DataFrame, Depends(get_train_df)]
