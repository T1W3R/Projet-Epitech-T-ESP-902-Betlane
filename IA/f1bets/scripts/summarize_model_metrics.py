#!/usr/bin/env python3
"""
Lit les CSV de métriques sous models/ et affiche un récapitulatif (stdout).

Prérequis : depuis la racine du package f1bets,
  export PYTHONPATH=src
  python3 scripts/summarize_model_metrics.py

Les fichiers peuvent être absents (message d’avertissement) ; certains sont
souvent listés dans .gitignore mais présents en local après entraînement.
"""
from __future__ import annotations

import csv
import statistics as st
import sys
from collections import defaultdict
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
_PKG_ROOT = _SCRIPT_DIR.parent
if (_PKG_ROOT / "src").is_dir():
    sys.path.insert(0, str(_PKG_ROOT / "src"))

from f1bets.config import MODELS_DIR  # noqa: E402


def _read_csv(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _float(x: str) -> float | None:
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def _print_advanced(rows: list[dict[str, str]]) -> None:
    path = MODELS_DIR / "advanced" / "metrics" / "metrics.csv"
    print(
        f"\n=== Classification avancée ({path.relative_to(MODELS_DIR.parent)}) ===")
    if not rows:
        print("  (fichier absent ou vide)")
        return
    # Agrège par (model, target) : moyenne des métriques numériques
    agg: dict[tuple[str, str], dict[str, list[float]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for r in rows:
        m, t = r.get("model", "?"), r.get("target", "?")
        for key in ("roc_auc", "pr_auc", "brier", "logloss"):
            v = _float(r.get(key, "") or "")
            if v is not None:
                agg[(m, t)][key].append(v)
    for (model, target) in sorted(agg.keys()):
        d = agg[(model, target)]
        parts = [f"model={model}", f"target={target}"]
        for key in ("roc_auc", "pr_auc", "brier", "logloss"):
            xs = d.get(key, [])
            if xs:
                parts.append(
                    f"{key}={st.mean(xs):.4f}"
                    + (f" (n={len(xs)})" if len(xs) > 1 else "")
                )
        print("  " + " | ".join(parts))


def _print_regression(rows: list[dict[str, str]]) -> None:
    path = MODELS_DIR / "regression" / "metrics" / "regression_metrics.csv"
    print(
        f"\n=== Régression position ({path.relative_to(MODELS_DIR.parent)}) ===")
    if not rows:
        print("  (fichier absent ou vide)")
        return
    agg: dict[str, dict[str, list[float]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for r in rows:
        model = r.get("model", "?")
        for key in ("mae", "rmse", "mape", "r2"):
            v = _float(r.get(key, "") or "")
            if v is not None:
                agg[model][key].append(v)
    for model in sorted(agg.keys()):
        d = agg[model]
        parts = [f"model={model}"]
        for key in ("mae", "rmse", "mape", "r2"):
            xs = d.get(key, [])
            if xs:
                parts.append(
                    f"{key}={st.mean(xs):.4f}"
                    + (f" (n={len(xs)})" if len(xs) > 1 else "")
                )
        print("  " + " | ".join(parts))


def _print_ranking(rows: list[dict[str, str]]) -> None:
    path = MODELS_DIR / "ranking" / "ranking_metrics.csv"
    print(f"\n=== Ranker ({path.relative_to(MODELS_DIR.parent)}) ===")
    if not rows:
        print("  (fichier absent ou vide)")
        return
    seen: set[tuple[str, ...]] = set()
    for r in rows:
        wt = r.get("win_temperature_val", "").strip()
        key = (r.get("model", ""), r.get("spearman_val_mean", ""), wt)
        if key in seen:
            continue
        seen.add(key)
        line = [
            f"model={r.get('model', '?')}",
            f"spearman_val_mean={r.get('spearman_val_mean', '—')}",
        ]
        if wt:
            line.append(f"win_temperature_val={wt}")
        print("  " + " | ".join(line))


def _print_backtest(rows: list[dict[str, str]]) -> None:
    path = MODELS_DIR / "backtest" / "backtest_by_race.csv"
    print(f"\n=== Backtest par GP ({path.relative_to(MODELS_DIR.parent)}) ===")
    if not rows:
        print("  (fichier absent ou vide)")
        return
    modes = {r.get("mode", "") for r in rows}
    print(f"  GPs: {len(rows)} | modes: {', '.join(sorted(modes))}")
    print(
        "  Note: mode frozen_model = fuite temporelle possible "
        "(modèle entraîné sur tout l’historique)."
    )

    def col_stats(name: str) -> None:
        xs = []
        for r in rows:
            v = _float(r.get(name, "") or "")
            if v is not None:
                xs.append(v)
        if not xs:
            return
        print(
            f"  {name}: mean={st.mean(xs):.4f} median={st.median(xs):.4f} "
            f"min={min(xs):.4f} max={max(xs):.4f}"
        )

    for c in (
        "brier_podium",
        "brier_top10",
        "logloss_podium",
        "logloss_top10",
        "spearman_neg_proba_vs_position",
    ):
        col_stats(c)

    def window(y0: int, y1: int) -> None:
        sub = [r for r in rows if y0 <= int(r["season"]) <= y1]
        if not sub:
            return
        bp = [float(r["brier_podium"]) for r in sub]
        bt = [float(r["brier_top10"]) for r in sub]
        sp = [
            float(r["spearman_neg_proba_vs_position"])
            for r in sub
            if r.get("spearman_neg_proba_vs_position", "").strip()
        ]
        print(
            f"  Fenêtre {y0}–{y1} (n={len(sub)} GP): "
            f"brier_podium_mean={st.mean(bp):.4f} "
            f"brier_top10_mean={st.mean(bt):.4f} "
            f"spearman_mean={st.mean(sp):.4f}"
        )

    window(2015, 2019)
    window(2020, 2024)
    seasons = [int(r["season"]) for r in rows]
    print(f"  Saisons couvertes: {min(seasons)} – {max(seasons)}")


def main() -> int:
    print("Récapitulatif métriques models/")
    print(f"MODELS_DIR={MODELS_DIR.resolve()}")

    _print_advanced(
        _read_csv(MODELS_DIR / "advanced" / "metrics" / "metrics.csv")
    )
    _print_regression(
        _read_csv(MODELS_DIR / "regression" /
                  "metrics" / "regression_metrics.csv")
    )
    _print_ranking(_read_csv(MODELS_DIR / "ranking" / "ranking_metrics.csv"))
    _print_backtest(
        _read_csv(MODELS_DIR / "backtest" / "backtest_by_race.csv"))

    print(
        "\nPour une évaluation sans fuite : "
        "python3 -m f1bets.modeling.backtest --walk-forward --fast "
        "(voir docs et README).\n"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
