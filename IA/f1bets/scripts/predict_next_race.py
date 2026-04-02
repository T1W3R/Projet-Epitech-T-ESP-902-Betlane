#!/usr/bin/env python3
"""
Prédiction pour le prochain GP 2026 : features réutilisées depuis f1bets, modèles joblib.
Réutilise build_features via load_features_for_gp (API) en branche parquet.
Lancement (depuis IA/f1bets, PYTHONPATH=src) : python scripts/predict_next_race.py [--round N] [-o chemin.csv]
Sortie : toujours un CSV (défaut predictions/…_prediction.csv, ou chemin --output).
"""

from __future__ import annotations

import argparse
import importlib.util
import re
import sys
import warnings
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from joblib import load
from scipy.stats import rankdata

from f1bets.api.dependencies import load_features_for_gp
from f1bets.config import ADVANCED_DIR, MODELS_DIR, PROCESSED_DIR, PROJECT_DIR, RANKING_DIR, SPRINT_MODELS_DIR
from f1bets.constants import SPRINT_CIRCUITS_2026
from f1bets.data.features import build_future_features, load_sprint_results_raw
from f1bets.data.jolpica_client import JolpicaClient
from f1bets.modeling.common import align_X_to_model, build_features  # noqa: F401
from f1bets.modeling.full_prediction import load_ranker_bundle
from f1bets.modeling.predict_next_race_infer import _scores_for_future_ranking
from f1bets.utils.io import read_parquet

# Copie conforme à api/dependencies.py (pickle stacking)


def _ensure_stacked_proba_pickle_aliases() -> None:
    """Rétablit la résolution pickle pour les bundles sauvegardés sous __main__/__mp_main__."""
    from f1bets.modeling.ensemble import StackedProbaClassifier

    for mod_name in ("__mp_main__", "__main__"):
        mod = sys.modules.get(mod_name)
        if mod is not None and not hasattr(mod, "StackedProbaClassifier"):
            setattr(mod, "StackedProbaClassifier", StackedProbaClassifier)


def _simulation_2026_module() -> Any:
    p = Path(__file__).resolve().parent / "_simulation_2026_data.py"
    spec = importlib.util.spec_from_file_location("_simulation_2026_data", p)
    if spec is None or spec.loader is None:
        raise ImportError(f"Impossible de charger {p}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _load_race_classifier_joblib(
    target: str, force_lgbm: bool = False
) -> tuple[Any | None, Path | None]:
    candidates = (
        [ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib"]
        if force_lgbm
        else [
            ADVANCED_DIR / target / "stacking" / "stack_cal.joblib",
            ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib",
        ]
    )
    for p in candidates:
        if not p.exists():
            continue
        try:
            clf = load(p)
            return clf, p
        except OSError as e:
            warnings.warn(f"Échec chargement {p}: {e}")
    warnings.warn(
        f"Aucun modèle {target} trouvé sous {ADVANCED_DIR / target} "
        f"(stack_cal.joblib ou lgbm_cal.joblib)."
    )
    return None, None


def _load_classifier_joblib(
    target: str,
    force_lgbm: bool = False,
    *,
    session: str = "race",
) -> tuple[Any | None, Path | None]:
    if session == "sprint":
        p = SPRINT_MODELS_DIR / target / "lgbm" / \
            f"lgbm_sprint_{target}.joblib"
        if p.exists():
            try:
                return load(p), p
            except OSError as e:
                warnings.warn(f"Échec chargement {p}: {e}")
        warnings.warn(
            f"Modèle sprint {target} absent ({p}) — utilisation des modèles course."
        )
        return _load_race_classifier_joblib(target, force_lgbm=force_lgbm)
    return _load_race_classifier_joblib(target, force_lgbm=force_lgbm)


def _proba_positive(clf: Any, X: pd.DataFrame) -> np.ndarray:
    Xa = align_X_to_model(clf, X)
    p = clf.predict_proba(Xa)
    if p.shape[1] > 1:
        return np.asarray(p[:, 1], dtype=float)
    return np.asarray(p[:, 0], dtype=float)


def _fallback_race_meta(round_: int) -> tuple[str, str]:
    RACE_META = _simulation_2026_module().RACE_META

    for row in RACE_META:
        if int(row["round"]) == int(round_):
            return str(row["race"]), str(row["circuit_id"])
    return f"round_{int(round_)}", ""


def _slug_gp(name: str) -> str:
    s = name.lower().replace(" ", "_")
    s = re.sub(r"[^a-z0-9_]", "", s)
    return s or "unknown"


def main() -> None:
    parser = argparse.ArgumentParser(description="Prédiction prochain GP 2026")
    parser.add_argument(
        "--round",
        type=int,
        default=None,
        metavar="N",
        help="Forcer le numéro de manche (sinon max(round)+1 dans train.parquet).",
    )
    parser.add_argument(
        "--session",
        choices=("race", "sprint", "qualifying", "sprint_qualifying"),
        default="race",
        help="race/sprint : classifieurs dédiés ; qualifying* : podium + ranker uniquement.",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        metavar="FICHIER.csv",
        help="Chemin du CSV de sortie (défaut : predictions/2026_NN_<gp>_prediction.csv).",
    )
    args = parser.parse_args()
    session = str(args.session)

    print("→ Chargement train.parquet …")
    train_path = PROCESSED_DIR / "train.parquet"
    train_df = read_parquet(train_path)
    s2026 = pd.to_numeric(train_df["season"], errors="coerce") == 2026
    if args.round is not None:
        next_round = int(args.round)
    else:
        if s2026.any():
            max_r = pd.to_numeric(
                train_df.loc[s2026, "round"], errors="coerce").max()
            max_round = int(max_r) if pd.notna(max_r) else 0
        else:
            max_round = 0
        next_round = max_round + 1

    race_name = ""
    circuit_id = ""
    client = JolpicaClient()
    try:
        sched = client.get_schedule(2026)
        for ev in sched:
            if int(ev["round"]) == int(next_round):
                race_name = str(ev.get("race", "") or "")
                circuit_id = str(ev.get("circuit_id", "") or "")
                break
    except Exception as e:
        warnings.warn(
            f"Jolpica schedule indisponible ({e!s}) — fallback statique.")
        race_name, circuit_id = _fallback_race_meta(next_round)

    if not race_name:
        race_name, circuit_id_fb = _fallback_race_meta(next_round)
        if not circuit_id:
            circuit_id = circuit_id_fb

    print(
        f"→ Prochain GP détecté : Round {next_round} — {race_name} ({circuit_id})"
    )

    cid_norm = str(circuit_id or "").strip().lower()
    if cid_norm and cid_norm in {c.lower() for c in SPRINT_CIRCUITS_2026}:
        print("⚡ Sprint Weekend")

    mask_gp = (pd.to_numeric(train_df["season"], errors="coerce") == 2026) & (
        pd.to_numeric(train_df["round"], errors="coerce") == next_round
    )
    if mask_gp.any():
        # X = build_features(sub) — identique à load_features_for_gp (dependencies)
        sub, X = load_features_for_gp(train_df, 2026, next_round)
        sub = sub.drop(columns=["_idx"], errors="ignore")
        source = "parquet"
    else:
        try:
            entries_df = client.get_drivers(2026, next_round)
        except Exception as e:
            warnings.warn(
                f"Jolpica drivers indisponible ({e!s}) — fallback pilotes statiques.")
            entries_df = pd.DataFrame()
        if entries_df.empty:
            warnings.warn(
                "Pilotes Jolpica vides ou indisponibles — fallback pilotes depuis "
                "train.parquet (saison 2026, driver_id alignés parquet)."
            )
            s2026_d = pd.to_numeric(
                train_df["season"], errors="coerce") == 2026
            drivers_2026 = (
                train_df.loc[s2026_d, "driver_id"].dropna().astype(
                    str).unique()
            )
            entries_df = pd.DataFrame(
                {
                    "driver_id": drivers_2026,
                    "constructor_id": "unknown",
                    "circuit_id": circuit_id,
                }
            )
        if entries_df.empty:
            print(
                "Erreur : aucun pilote pour ce round (Jolpica vide et pas de fallback).",
                file=sys.stderr,
            )
            sys.exit(1)
        entries_df = entries_df.copy()
        entries_df["driver_id"] = entries_df["driver_id"].astype(str)
        entries_df["constructor_id"] = entries_df["constructor_id"].astype(str)
        entries_df["circuit_id"] = circuit_id
        for opt in ("qual_pos", "grid", "rain_bool"):
            if opt not in entries_df.columns:
                entries_df[opt] = np.nan
        sub, X = build_future_features(
            train_df,
            2026,
            next_round,
            entries_df,
            sprint_hist=load_sprint_results_raw(),
        )
        source = "future (Jolpica)"

    n_pil = len(sub)
    if n_pil == 0:
        print("Erreur : aucun pilote dans le sous-jeu features.", file=sys.stderr)
        sys.exit(1)

    print(f"→ Features construites depuis : {source} — {n_pil} pilotes")

    _ensure_stacked_proba_pickle_aliases()
    future_gp = source == "future (Jolpica)"
    model_session = "race" if session in (
        "qualifying", "sprint_qualifying") else session

    clf_podium, path_podium = _load_classifier_joblib(
        "podium",
        force_lgbm=future_gp or model_session == "sprint",
        session=model_session,
    )
    clf_top10, path_top10 = _load_classifier_joblib(
        "top10",
        force_lgbm=future_gp or model_session == "sprint",
        session=model_session,
    )

    sprint_ranker_path = SPRINT_MODELS_DIR / \
        "ranking" / "lgbm_sprint_ranker.joblib"
    if model_session == "sprint":
        ranker_bundle = load_ranker_bundle(sprint_ranker_path)
        if ranker_bundle is None:
            warnings.warn(
                f"Ranker sprint absent ({sprint_ranker_path}) — fallback ranker course."
            )
            ranker_bundle = load_ranker_bundle()
    else:
        ranker_bundle = load_ranker_bundle()
    if ranker_bundle is None:
        warnings.warn(
            f"Ranker absent — fichier attendu : {RANKING_DIR / 'lgbm_ranker.joblib'}"
        )

    p_podium = (
        _proba_positive(clf_podium, X)
        if clf_podium is not None
        else np.full(n_pil, np.nan)
    )
    p_top10 = (
        _proba_positive(clf_top10, X)
        if clf_top10 is not None
        else np.full(n_pil, np.nan)
    )

    if ranker_bundle is not None and ranker_bundle.get("model") is not None:
        ranker = ranker_bundle["model"]
        Xr = align_X_to_model(ranker, X)
        raw_scores = np.asarray(ranker.predict(Xr), dtype=float)
        rank_for_order = _scores_for_future_ranking(
            raw_scores,
            p_podium,
            blend=future_gp and session == "race",
        )
        predicted_rank = rankdata(-rank_for_order, method="min").astype(int)
        ranker_score = raw_scores
    else:
        scores = np.full(n_pil, np.nan)
        predicted_rank = rankdata(
            -np.nan_to_num(p_podium, nan=0.0), method="min"
        ).astype(int)
        ranker_score = scores

    driver_ids = sub["driver_id"].astype(str).values
    results = pd.DataFrame(
        {
            "predicted_rank": predicted_rank,
            "driver_id": driver_ids,
            "P_podium": p_podium,
            "P_top10": p_top10,
            "ranker_score": ranker_score,
        }
    )
    if session in ("qualifying", "sprint_qualifying"):
        label = "SQ" if session == "sprint_qualifying" else "Q"
        print(
            f"→ Mode {label} : colonnes P_podium + ranker_score (tri par ranker_score)")
        results = results.sort_values(
            "ranker_score", ascending=False, kind="mergesort", na_position="last"
        ).reset_index(drop=True)
        results = results[["driver_id", "P_podium", "ranker_score"]]
    else:
        results = results.sort_values("predicted_rank", kind="mergesort").reset_index(
            drop=True
        )

    ranker_ok = ranker_bundle is not None and ranker_bundle.get(
        "model") is not None
    print(f"→ Répertoire modèles (MODELS_DIR)={MODELS_DIR}")
    print(
        "→ Modèles chargés : "
        f"podium={path_podium or 'absent'}, "
        f"top10={path_top10 or 'absent'}, "
        f"ranker={'ok' if ranker_ok else 'absent'}, "
        f"session={session}"
    )

    try:
        from tabulate import tabulate

        print(tabulate(results, headers="keys",
              tablefmt="github", showindex=False))
    except ImportError:
        print(results.to_string(index=False))

    print()
    if session not in ("qualifying", "sprint_qualifying"):
        print("━━━ Confiance indicative ━━━")
        print("Spearman backtest moyen : ~0.76 (2015–2024, frozen model)")
        print("⚠ Cette valeur n'est pas une IC statistique sur ce GP spécifique.")

    season_year = 2026
    results_csv = results.copy()
    for col, val in (
        ("session", session),
        ("circuit_id", circuit_id or ""),
        ("race_name", race_name or ""),
        ("round", int(next_round)),
        ("season", int(season_year)),
    ):
        results_csv.insert(0, col, val)

    if args.output is not None:
        out_path = args.output.expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
    else:
        pred_dir = PROJECT_DIR / "predictions"
        pred_dir.mkdir(parents=True, exist_ok=True)
        slug = _slug_gp(race_name)
        sess_slug = "" if session == "race" else f"_{session}"
        filename = f"{season_year}_{next_round:02d}_{slug}{sess_slug}_prediction.csv"
        out_path = pred_dir / filename

    results_csv.to_csv(out_path, index=False)
    print(f"→ Résultats sauvegardés : {out_path}")


if __name__ == "__main__":
    main()
