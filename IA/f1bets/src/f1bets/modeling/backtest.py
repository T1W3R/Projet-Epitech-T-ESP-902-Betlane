"""
Backtesting course par course : Brier, log loss, Spearman (rang) sur l'historique.

Mode par défaut : modèles podium/top10 chargés depuis le disque (joblib), entraînés
sur tout l'historique disponible à l'entraînement — les métriques par GP intègrent
donc une fuite temporelle (le modèle a « vu » des courses postérieures au GP noté).

Mode ``--walk-forward`` : pour chaque GP, ré-entraînement podium + top10 uniquement sur
les lignes strictement antérieures à (season, round), puis prédiction sur ce GP —
approximation d'une évaluation sans fuite (coûteux sur tout l'historique).
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from joblib import load
from sklearn.metrics import brier_score_loss, log_loss

from f1bets.config import ADVANCED_DIR, MODELS_DIR, PROCESSED_DIR
from f1bets.modeling.common import align_X_to_model, build_features
from f1bets.modeling.evaluate import (
    accuracy_at_threshold,
    baseline_start_podium_proba,
    baseline_start_top10_proba,
)
from f1bets.modeling.temporal_cv import event_key
from f1bets.utils.io import read_parquet

MIN_SPEARMAN_N = 3
_RANK_STD_EPS = 1e-12


def spearman_neg_proba_vs_position(
    p_podium: np.ndarray,
    position: np.ndarray,
    *,
    min_n: int = MIN_SPEARMAN_N,
) -> tuple[float, int]:
    """
    Spearman entre ``-proba_podium`` et ``position`` (meilleure proba ↔ place basse).

    Retourne ``(rho, n_valid)``. ``rho`` est NaN si ``n_valid < min_n``, si les rangs
    sont constants, ou si la corrélation n'est pas définie.
    """
    p_podium = np.asarray(p_podium, dtype=float)
    position = np.asarray(position, dtype=float)
    mask = np.isfinite(p_podium) & np.isfinite(position)
    n_valid = int(mask.sum())
    if n_valid < min_n:
        return float("nan"), n_valid
    a = -p_podium[mask]
    b = position[mask]
    ra = pd.Series(a).rank(method="average").to_numpy(dtype=float)
    rb = pd.Series(b).rank(method="average").to_numpy(dtype=float)
    std_a = float(np.nanstd(ra))
    std_b = float(np.nanstd(rb))
    if std_a < _RANK_STD_EPS or std_b < _RANK_STD_EPS:
        return float("nan"), n_valid
    c = np.corrcoef(ra, rb)[0, 1]
    if not np.isfinite(c):
        return float("nan"), n_valid
    return float(c), n_valid


def _start_positions(g: pd.DataFrame) -> np.ndarray:
    """Position de départ effective : qual_pos, sinon grid."""
    if "qual_pos" in g.columns:
        q = pd.to_numeric(g["qual_pos"], errors="coerce")
    else:
        q = pd.Series(np.nan, index=g.index, dtype=float)
    if "grid" in g.columns:
        gr = pd.to_numeric(g["grid"], errors="coerce")
        q = q.fillna(gr)
    return q.fillna(99.0).to_numpy(dtype=float)


def _y_podium_top10(g: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    y_p = (
        g["target_podium"].to_numpy()
        if "target_podium" in g.columns
        else (pd.to_numeric(g["position"], errors="coerce") <= 3)
        .fillna(0)
        .astype(int)
        .to_numpy()
    )
    y_t = (
        g["target_top10"].to_numpy()
        if "target_top10" in g.columns
        else (pd.to_numeric(g["position"], errors="coerce") <= 10)
        .fillna(0)
        .astype(int)
        .to_numpy()
    )
    return y_p, y_t


def _eval_mask(
    y_p: np.ndarray, y_t: np.ndarray, p_p: np.ndarray, p_t: np.ndarray
) -> np.ndarray:
    return (
        np.isfinite(p_p)
        & np.isfinite(p_t)
        & np.isfinite(y_p.astype(float))
        & np.isfinite(y_t.astype(float))
    )


def _safe_log_loss(y: np.ndarray, p: np.ndarray) -> tuple[float, int]:
    y = np.asarray(y)
    p = np.asarray(p, dtype=float)
    if len(y) == 0:
        return float("nan"), 0
    n_classes = int(len(np.unique(y)))
    if n_classes < 2:
        return float("nan"), n_classes
    p_c = np.clip(p, 1e-15, 1.0 - 1e-15)
    ll = log_loss(y, np.vstack([1.0 - p_c, p_c]).T, labels=[0, 1])
    return float(ll), n_classes


def _brier_safe(y: np.ndarray, p: np.ndarray) -> float:
    if len(y) == 0:
        return float("nan")
    return float(brier_score_loss(y, p))


def _predict_pair(
    clf_p: Any,
    clf_t: Any,
    X: pd.DataFrame,
) -> tuple[np.ndarray, np.ndarray]:
    Xp = align_X_to_model(clf_p, X)
    Xt = align_X_to_model(clf_t, X)
    p_p = clf_p.predict_proba(Xp)[:, 1]
    p_t = clf_t.predict_proba(Xt)[:, 1]
    return np.asarray(p_p, dtype=float), np.asarray(p_t, dtype=float)


def run_backtest(
    season_min: int | None = None,
    season_max: int | None = None,
    out_csv: Path | None = None,
    *,
    walk_forward: bool = False,
    fast: bool = False,
) -> pd.DataFrame:
    df = read_parquet(PROCESSED_DIR / "train.parquet").copy()
    keys = event_key(df)
    df["_k"] = keys
    if season_min is not None:
        df = df[pd.to_numeric(df["season"], errors="coerce") >= season_min]
    if season_max is not None:
        df = df[pd.to_numeric(df["season"], errors="coerce") <= season_max]

    clf_p_frozen: Any = None
    clf_t_frozen: Any = None
    if not walk_forward:
        podium_path = ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib"
        top10_path = ADVANCED_DIR / "top10" / "lgbm" / "lgbm_cal.joblib"
        if not podium_path.exists() or not top10_path.exists():
            raise FileNotFoundError("Modèles podium/top10 LGBM requis pour le backtest")
        clf_p_frozen = load(podium_path)
        clf_t_frozen = load(top10_path)

    rows: list[dict] = []
    full_df_for_wf = df.copy()
    if walk_forward:
        from f1bets.modeling.train_lightgbm import fit_calibrated_lgbm

    for (season, rnd), g in df.groupby(["season", "round"], sort=True):
        g = g.copy()
        X = build_features(g)
        y_p, y_t = _y_podium_top10(g)
        pos = pd.to_numeric(g["position"], errors="coerce").to_numpy(dtype=float)

        wf_trained = float("nan")
        wf_reason = ""
        p_p: np.ndarray
        p_t: np.ndarray

        if walk_forward:
            current_key = int(g["_k"].iloc[0])
            train_df = full_df_for_wf[full_df_for_wf["_k"] < current_key]
            if len(train_df) < 30:
                wf_trained = 0.0
                wf_reason = "insufficient_train_rows"
                p_p = np.full(len(g), np.nan)
                p_t = np.full(len(g), np.nan)
            else:
                X_tr = build_features(train_df)
                yp_tr, yt_tr = _y_podium_top10(train_df)
                if len(np.unique(yp_tr)) < 2 or len(np.unique(yt_tr)) < 2:
                    wf_trained = 0.0
                    wf_reason = "single_class_train"
                    p_p = np.full(len(g), np.nan)
                    p_t = np.full(len(g), np.nan)
                else:
                    try:
                        clf_pw = fit_calibrated_lgbm(X_tr, yp_tr, fast=fast)
                        clf_tw = fit_calibrated_lgbm(X_tr, yt_tr, fast=fast)
                        p_p, p_t = _predict_pair(clf_pw, clf_tw, X)
                        wf_trained = 1.0
                        wf_reason = ""
                    except Exception:
                        wf_trained = 0.0
                        wf_reason = "fit_failed"
                        p_p = np.full(len(g), np.nan)
                        p_t = np.full(len(g), np.nan)
        else:
            try:
                p_p, p_t = _predict_pair(clf_p_frozen, clf_t_frozen, X)
            except Exception:
                continue

        m = _eval_mask(y_p, y_t, p_p, p_t)
        ypm, ytm = y_p[m], y_t[m]
        ppm, ptm = p_p[m], p_t[m]

        b_p = _brier_safe(ypm, ppm)
        b_t = _brier_safe(ytm, ptm)
        ll_p, ncp = _safe_log_loss(ypm, ppm)
        ll_t, nct = _safe_log_loss(ytm, ptm)

        sp, sp_n = spearman_neg_proba_vs_position(p_p, pos, min_n=MIN_SPEARMAN_N)

        starts_m = _start_positions(g)[m]
        p_t_bl = baseline_start_top10_proba(starts_m)
        p_p_bl = baseline_start_podium_proba(starts_m)
        b_t_bl = _brier_safe(ytm, p_t_bl)
        b_p_bl = _brier_safe(ypm, p_p_bl)
        ll_t_bl, _ = _safe_log_loss(ytm, p_t_bl)
        ll_p_bl, _ = _safe_log_loss(ypm, p_p_bl)
        acc_t = accuracy_at_threshold(ytm, ptm, 0.5)
        acc_t_bl = accuracy_at_threshold(ytm, p_t_bl, 0.5)

        row: dict[str, Any] = {
            "season": int(season),
            "round": int(rnd),
            "mode": "walk_forward" if walk_forward else "frozen_model",
            "brier_podium": b_p,
            "brier_top10": b_t,
            "logloss_podium": ll_p,
            "logloss_top10": ll_t,
            "n_classes_podium": ncp,
            "n_classes_top10": nct,
            "spearman_neg_proba_vs_position": sp,
            "spearman_n": sp_n,
            "n": len(g),
            "accuracy_top10_at_05": acc_t,
            "accuracy_top10_baseline_qual_at_05": acc_t_bl,
            "brier_top10_baseline_qual": b_t_bl,
            "brier_podium_baseline_qual": b_p_bl,
            "logloss_top10_baseline_qual": ll_t_bl,
            "logloss_podium_baseline_qual": ll_p_bl,
        }
        if walk_forward:
            row["walk_forward_trained"] = wf_trained
            row["walk_forward_skip_reason"] = wf_reason
        rows.append(row)

    report = pd.DataFrame(rows)
    if out_csv is not None:
        out_csv.parent.mkdir(parents=True, exist_ok=True)
        report.to_csv(out_csv, index=False)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Backtest par GP. Sans --walk-forward : modèles joblib figés (fuite temporelle). "
            "Avec --walk-forward : entraînement uniquement sur l'historique strictement "
            "avant chaque GP (très coûteux)."
        )
    )
    parser.add_argument("--season-min", type=int, default=None)
    parser.add_argument("--season-max", type=int, default=None)
    parser.add_argument(
        "--walk-forward",
        "--no-leakage",
        action="store_true",
        dest="walk_forward",
        help="Ré-entraîner podium+top10 sur le passé strict avant chaque GP (anti-fuite).",
    )
    parser.add_argument(
        "--fast",
        action="store_true",
        help="Avec --walk-forward : moins d'estimateurs LGBM (comme train_lightgbm --fast).",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=MODELS_DIR / "backtest" / "backtest_by_race.csv",
    )
    args = parser.parse_args()
    rep = run_backtest(
        args.season_min,
        args.season_max,
        args.out,
        walk_forward=args.walk_forward,
        fast=args.fast,
    )
    if not rep.empty:
        print(rep.describe().to_string())
    print(f"Rapport écrit : {args.out}")


if __name__ == "__main__":
    main()
