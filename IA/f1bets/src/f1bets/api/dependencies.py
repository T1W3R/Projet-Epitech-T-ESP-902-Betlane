"""
Chargement au démarrage et dépendances FastAPI (injection).
"""

from __future__ import annotations

import json
import logging
import sys
from collections.abc import Generator
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Any

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Request
from joblib import load

from f1bets.config import ADVANCED_DIR, PROCESSED_DIR, RAW_DIR, REGRESSION_DIR
from f1bets.constants import FEATURE_COLUMNS
from f1bets.modeling.common import build_features

logger = logging.getLogger(__name__)


def _file_stat_meta(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"path": str(path), "exists": False}
    st = path.stat()
    return {
        "path": str(path.resolve()),
        "exists": True,
        "size_bytes": st.st_size,
        "mtime_utc": datetime.fromtimestamp(
            st.st_mtime, tz=timezone.utc
        ).isoformat(),
    }


def _ensure_stacked_proba_pickle_aliases() -> None:
    """Rétablit la résolution pickle pour les bundles sauvegardés sous __main__/__mp_main__."""
    from f1bets.modeling.ensemble import StackedProbaClassifier

    for mod_name in ("__mp_main__", "__main__"):
        mod = sys.modules.get(mod_name)
        if mod is not None and not hasattr(mod, "StackedProbaClassifier"):
            setattr(mod, "StackedProbaClassifier", StackedProbaClassifier)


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
    _ensure_stacked_proba_pickle_aliases()

    drivers_path = Path(__file__).resolve(
    ).parent.parent / "data" / "drivers.json"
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

    train_path = PROCESSED_DIR / "train.parquet"
    train_meta = _file_stat_meta(train_path)
    try:
        app.state.train_df = read_parquet(train_path)
        train_meta["rows"] = len(app.state.train_df)
        logger.info(
            "train.parquet chargé : %s lignes depuis %s (mtime_utc=%s, %s octets)",
            train_meta["rows"],
            train_meta.get("path", train_path),
            train_meta.get("mtime_utc", "—"),
            train_meta.get("size_bytes", "—"),
        )
    except Exception as e:
        logger.warning("train.parquet non chargé (%s): %s", train_path, e)
        app.state.train_df = None
        train_meta["rows"] = None

    def _load_classifier_target(target: str):
        candidates = (
            ADVANCED_DIR / target / "stacking" / "stack_cal.joblib",
            ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib",
        )
        tried: list[dict[str, Any]] = []
        for p in candidates:
            meta = _file_stat_meta(p)
            meta["role"] = target
            if not p.exists():
                tried.append({**meta, "loaded": False, "error": None})
                continue
            try:
                m = load(p)
                logger.info(
                    "Modèle %s chargé depuis %s (mtime_utc=%s, %s octets)",
                    target,
                    meta["path"],
                    meta.get("mtime_utc", "—"),
                    meta.get("size_bytes", "—"),
                )
                tried.append({**meta, "loaded": True, "error": None})
                return m, tried
            except OSError as e:
                logger.warning("Échec chargement %s: %s", p, e)
                tried.append(
                    {**meta, "loaded": False, "error": f"OSError: {e}"}
                )
            except Exception as e:
                logger.warning(
                    "Échec chargement %s (%s): %s",
                    p,
                    type(e).__name__,
                    e,
                )
                tried.append(
                    {
                        **meta,
                        "loaded": False,
                        "error": f"{type(e).__name__}: {e}",
                    }
                )
        return None, tried

    app.state.model_podium, podium_load = _load_classifier_target("podium")
    app.state.model_top10, top10_load = _load_classifier_target("top10")
    app.state.model_dnf, dnf_load = _load_classifier_target("dnf")

    app.state.model_position = None
    position_meta: dict[str, Any] | None = None
    for pos_path in (
        REGRESSION_DIR / "lgbm" / "lgbm_regressor.joblib",
        REGRESSION_DIR / "ensemble" / "regression_stack.joblib",
        REGRESSION_DIR / "rf" / "rf_regressor.joblib",
    ):
        if pos_path.exists():
            try:
                app.state.model_position = load(pos_path)
                position_meta = _file_stat_meta(pos_path)
                logger.info(
                    "Régresseur position chargé: %s (mtime_utc=%s)",
                    pos_path,
                    position_meta.get("mtime_utc", "—"),
                )
                break
            except OSError as e:
                logger.warning(
                    "Échec chargement régresseur %s: %s", pos_path, e)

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
            app.state.sentiment_analyzer = F1SentimentAnalyzer(
                use_transformer=True)
        else:
            app.state.sentiment_analyzer = None
    except Exception as e:
        logger.warning("Analyseur de sentiment non initialisé: %s", e)
        app.state.sentiment_analyzer = None

    ready_predict = (
        app.state.train_df is not None
        and app.state.model_podium is not None
        and app.state.model_top10 is not None
    )
    app.state.ml_readiness = {
        "ready_for_predict": ready_predict,
        "train_parquet": train_meta,
        "classifiers": {
            "podium": podium_load,
            "top10": top10_load,
            "dnf": dnf_load,
        },
        "regression_position": position_meta,
        "config": {
            "ADVANCED_DIR": str(ADVANCED_DIR.resolve()),
            "PROCESSED_DIR": str(PROCESSED_DIR.resolve()),
            "REGRESSION_DIR": str(REGRESSION_DIR.resolve()),
        },
    }
    if ready_predict:
        logger.info(
            "ML readiness: OK (train.parquet + podium + top10) — "
            "/predict et /predict/future disponibles."
        )
    else:
        logger.warning(
            "ML readiness: INCOMPLET — /predict et /predict/future renverront 503 "
            "tant que train.parquet et les modèles podium/top10 ne sont pas chargés."
        )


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
