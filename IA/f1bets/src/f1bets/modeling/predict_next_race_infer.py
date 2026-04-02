"""
Inférence alignée sur scripts/predict_next_race.py (features + podium/top10 + rang ranker).

Utilisé par /suggest/narrative pour injecter les mêmes probas que le script CLI.
"""

from __future__ import annotations

import importlib.util
import logging
import sys
from typing import Any

import numpy as np
import pandas as pd
from joblib import load
from scipy.stats import rankdata

from f1bets.api.dependencies import load_features_for_gp
from f1bets.config import ADVANCED_DIR, PROJECT_DIR
from f1bets.data.features import build_future_features, load_sprint_results_raw
from f1bets.data.jolpica_client import JolpicaClient
from f1bets.modeling.common import align_X_to_model
from f1bets.modeling.full_prediction import load_ranker_bundle

logger = logging.getLogger(__name__)


def _ensure_stacked_proba_pickle_aliases() -> None:
    from f1bets.modeling.ensemble import StackedProbaClassifier

    for mod_name in ("__mp_main__", "__main__"):
        mod = sys.modules.get(mod_name)
        if mod is not None and not hasattr(mod, "StackedProbaClassifier"):
            setattr(mod, "StackedProbaClassifier", StackedProbaClassifier)


def _simulation_2026_module() -> Any:
    p = PROJECT_DIR / "scripts" / "_simulation_2026_data.py"
    if not p.exists():
        return None
    spec = importlib.util.spec_from_file_location("_simulation_2026_data", p)
    if spec is None or spec.loader is None:
        return None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _fallback_race_meta_2026(round_: int) -> tuple[str, str]:
    mod = _simulation_2026_module()
    if mod is None:
        return f"round_{int(round_)}", ""
    for row in mod.RACE_META:
        if int(row["round"]) == int(round_):
            return str(row["race"]), str(row.get("circuit_id", "") or "")
    return f"round_{int(round_)}", ""


def _proba_positive(clf: Any, X: pd.DataFrame) -> np.ndarray:
    Xa = align_X_to_model(clf, X)
    p = clf.predict_proba(Xa)
    if p.shape[1] > 1:
        return np.asarray(p[:, 1], dtype=float)
    return np.asarray(p[:, 0], dtype=float)


def build_sub_X_like_predict_next_race(
    train_df: pd.DataFrame,
    season: int,
    round_: int,
    *,
    entries: list[dict[str, Any]] | None,
) -> tuple[pd.DataFrame, pd.DataFrame, str]:
    """
    Même branchement que predict_next_race.py : parquet → future Jolpica + fallback pilotes 2026.

    ``entries`` : liste de dicts (FutureEntry.model_dump()), ou None / [].
    """
    s_num = pd.to_numeric(train_df["season"], errors="coerce")
    r_num = pd.to_numeric(train_df["round"], errors="coerce")
    mask_gp = (s_num == int(season)) & (r_num == int(round_))
    if mask_gp.any():
        sub, X = load_features_for_gp(train_df, int(season), int(round_))
        sub = sub.drop(columns=["_idx"], errors="ignore")
        return sub, X, "parquet"

    if entries:
        sub, X = build_future_features(
            train_df,
            int(season),
            int(round_),
            pd.DataFrame(entries),
            sprint_hist=load_sprint_results_raw(),
        )
        return sub, X, "future (Jolpica)"

    race_name = ""
    circuit_id = ""
    client = JolpicaClient()
    try:
        sched = client.get_schedule(int(season))
        for ev in sched:
            if int(ev["round"]) == int(round_):
                race_name = str(ev.get("race", "") or "")
                circuit_id = str(ev.get("circuit_id", "") or "")
                break
    except Exception as e:
        logger.warning(
            "Jolpica schedule indisponible (%s) — fallback statique.", e)
        if int(season) == 2026:
            race_name, circuit_id = _fallback_race_meta_2026(int(round_))

    if not race_name and int(season) == 2026:
        race_name, cid_fb = _fallback_race_meta_2026(int(round_))
        if not circuit_id:
            circuit_id = cid_fb

    try:
        entries_df = client.get_drivers(int(season), int(round_))
    except Exception as e:
        logger.warning("Jolpica drivers indisponible (%s).", e)
        entries_df = pd.DataFrame()

    if entries_df.empty:
        if int(season) != 2026:
            raise ValueError(
                f"GP absent du parquet (season={season}, round={round_}) et pas d'entries ; "
                "Jolpica vide — fournissez `entries` dans la requête."
            )
        logger.warning(
            "Pilotes Jolpica vides — fallback driver_id depuis train.parquet (saison 2026)."
        )
        s2026 = pd.to_numeric(train_df["season"], errors="coerce") == 2026
        drivers_2026 = train_df.loc[s2026,
                                    "driver_id"].dropna().astype(str).unique()
        entries_df = pd.DataFrame(
            {
                "driver_id": drivers_2026,
                "constructor_id": "unknown",
                "circuit_id": circuit_id,
            }
        )

    if entries_df.empty:
        raise ValueError(
            "Aucun pilote pour ce GP (entries / Jolpica / fallback vides).")

    entries_df = entries_df.copy()
    entries_df["driver_id"] = entries_df["driver_id"].astype(str)
    entries_df["constructor_id"] = entries_df["constructor_id"].astype(str)
    entries_df["circuit_id"] = circuit_id
    for opt in ("qual_pos", "grid", "rain_bool"):
        if opt not in entries_df.columns:
            entries_df[opt] = np.nan

    sub, X = build_future_features(
        train_df,
        int(season),
        int(round_),
        entries_df,
        sprint_hist=load_sprint_results_raw(),
    )
    return sub, X, "future (Jolpica)"


def load_lgbm_cal_pair(target: str) -> Any:
    p = ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib"
    if not p.exists():
        raise FileNotFoundError(f"Modèle absent : {p}")
    return load(p)


def _scores_for_future_ranking(
    raw_scores: np.ndarray,
    p_podium: np.ndarray,
    *,
    blend: bool,
    weight: float = 0.22,
) -> np.ndarray:
    """GP futur : le ranker seul est instable ; ajoute un peu de logit(P_podium) pour le tri."""
    s = np.asarray(raw_scores, dtype=float)
    if not blend or weight <= 0:
        return s
    pp = np.clip(np.asarray(p_podium, dtype=float), 1e-5, 1.0 - 1e-5)
    logit_p = np.log(pp / (1.0 - pp))
    return s + weight * logit_p


def infer_podium_top10_rank_like_script(
    sub: pd.DataFrame,
    X: pd.DataFrame,
    *,
    clf_podium: Any,
    clf_top10: Any,
    ranker_bundle: dict[str, Any] | None,
    blend_ranker_with_podium: bool = False,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """P_podium, P_top10, predicted_rank (1 = meilleur, comme rankdata(-scores))."""
    n = len(sub)
    p_podium = (
        _proba_positive(
            clf_podium, X) if clf_podium is not None else np.full(n, np.nan)
    )
    p_top10 = (
        _proba_positive(
            clf_top10, X) if clf_top10 is not None else np.full(n, np.nan)
    )
    if ranker_bundle is not None and ranker_bundle.get("model") is not None:
        ranker = ranker_bundle["model"]
        Xr = align_X_to_model(ranker, X)
        raw = np.asarray(ranker.predict(Xr), dtype=float)
        scores = _scores_for_future_ranking(
            raw,
            p_podium,
            blend=blend_ranker_with_podium,
        )
        predicted_rank = rankdata(-scores, method="min").astype(int)
    else:
        predicted_rank = rankdata(
            -np.nan_to_num(p_podium, nan=0.0), method="min"
        ).astype(int)
    return p_podium, p_top10, predicted_rank


def resolve_driver_row_index(
    sub: pd.DataFrame,
    driver_query: str,
    registry: dict[str, Any],
) -> int | None:
    q = driver_query.strip().lower()
    ids = sub["driver_id"].astype(str).values
    for i, did in enumerate(ids):
        if did.lower() == q:
            return i
        reg = registry.get(did) or registry.get(str(did))
        if isinstance(reg, dict):
            code = str(reg.get("code", "") or "").lower()
            name = str(reg.get("name", "") or "").lower()
            if code == q or name == q:
                return i
    for i, did in enumerate(ids):
        reg = registry.get(did) or registry.get(str(did))
        if not isinstance(reg, dict):
            continue
        name = str(reg.get("name", "") or "").lower()
        if q in name or name in q:
            return i
    return None
