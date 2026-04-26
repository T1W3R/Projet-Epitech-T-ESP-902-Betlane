#!/usr/bin/env python3
"""
Enchaîne 5 prédictions `/predict/full` (saison 2026, rounds 1–5) avec grille
évoluant selon `expected_position` (+ logique `evolve_grid` partagée avec
`simulation_2026_5gp.json`).

Prérequis : API f1bets démarrée, `data/processed/train.parquet` et modèles chargés.

Usage:
  python3 scripts/run_season_simulation.py --base-url http://127.0.0.1:8000 \\
      --output examples/api_simulation_2026_5gp.json
"""

from __future__ import annotations
from _simulation_2026_data import DRIVERS_BASE_ORDER, RACE_META, evolve_grid

import argparse
import json
import sys
from pathlib import Path
from typing import Any

import requests

# Import relatif au dossier scripts/
_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))


DRIVER_TEAM: dict[str, str] = {d: t for d, _, t in DRIVERS_BASE_ORDER}


def _entries_for_grid(
    grid_order: list[str],
    circuit_id: str,
    rain_bool: int,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for pos, did in enumerate(grid_order, start=1):
        out.append(
            {
                "driver_id": did,
                "constructor_id": DRIVER_TEAM[did],
                "circuit_id": str(circuit_id),
                "grid": pos,
                "qual_pos": pos,
                "rain_bool": rain_bool,
            }
        )
    return out


def _top_picks(drivers: list[dict[str, Any]], mode: str) -> list[dict[str, float]]:
    scored: list[tuple[str, float]] = []
    for d in drivers:
        rs = d.get("recommendation_scores") or {}
        if mode not in rs:
            continue
        scored.append((d["driver_id"], float(rs[mode])))
    scored.sort(key=lambda x: -x[1])
    return [{"driver_id": a, "score": round(b, 4)} for a, b in scored[:10]]


def _dnf_risk_block(drivers: list[dict[str, Any]], limit: int = 8) -> list[dict[str, Any]]:
    ranked = sorted(drivers, key=lambda d: -float(d.get("dnf_prob", 0.0)))
    block: list[dict[str, Any]] = []
    for d in ranked[:limit]:
        block.append(
            {
                "driver_id": d["driver_id"],
                "proba_dnf": round(float(d.get("dnf_prob", 0.0)), 4),
                "rationale": "Sortie modèle DNF + contexte grille / météo course",
            }
        )
    return block


def _sentiment_from_api(drivers: list[dict[str, Any]]) -> dict[str, Any]:
    scores = {
        d["driver_id"]: round(float(d.get("sentiment_score", 0.0)), 3)
        for d in drivers
    }
    best = max(drivers, key=lambda x: float(x.get("win_prob", 0.0)))
    return {
        "headline": "Agrégation sentiment pilotes via bundle /predict/full (scores normalisés).",
        "winner_narrative_focus": best["driver_id"],
        "driver_sentiment_score": scores,
        "next_race_impact": "Réutiliser les scores comme prior léger si le module NLP est actif.",
    }


def fetch_full_prediction(
    base_url: str,
    season: int,
    round_: int,
    entries: list[dict[str, Any]],
    race_name: str,
    *,
    timeout: float = 120.0,
) -> dict[str, Any]:
    url = base_url.rstrip("/") + "/predict/full"
    payload: dict[str, Any] = {
        "season": season,
        "round": round_,
        "entries": entries,
        "race_name": race_name,
        "include_narrative": True,
        "include_strategy": True,
        "include_shap": False,
        "normalize_win_probabilities": True,
    }
    r = requests.post(url, json=payload, timeout=timeout)
    r.raise_for_status()
    return r.json()


def run_chain(base_url: str, season: int) -> dict[str, Any]:
    grid_order = [d[0] for d in DRIVERS_BASE_ORDER]
    races_out: list[dict[str, Any]] = []

    for idx, meta in enumerate(RACE_META):
        entries = _entries_for_grid(
            grid_order,
            meta["circuit_id"],
            int(meta["rain_bool"]),
        )
        raw = fetch_full_prediction(
            base_url,
            season,
            int(meta["round"]),
            entries,
            meta["race"],
        )
        drivers = raw.get("drivers") or []

        predictions = [
            {
                "driver_id": d["driver_id"],
                "name": d.get("name", d["driver_id"]),
                "grid": next(
                    (e["grid"]
                     for e in entries if e["driver_id"] == d["driver_id"]),
                    None,
                ),
                "proba_win": round(float(d.get("win_prob", 0.0)), 4),
                "proba_podium": round(float(d.get("podium_prob", 0.0)), 4),
                "proba_top10": round(float(d.get("top10_prob", 0.0)), 4),
                "proba_dnf": round(float(d.get("dnf_prob", 0.0)), 4),
                "expected_position": round(float(d.get("expected_position", 0.0)), 2),
            }
            for d in drivers
        ]

        race_doc = {
            "race": meta["race"],
            "round": meta["round"],
            "circuit_id": meta["circuit_id"],
            "weather": meta["weather"],
            "rain_bool": meta["rain_bool"],
            "incidents_note": meta["incidents"],
            "predictions": predictions,
            "top_picks": {
                "basic": _top_picks(drivers, "basic"),
                "hybrid": _top_picks(drivers, "hybrid"),
                "advanced": _top_picks(drivers, "advanced"),
            },
            "dnf_risk": _dnf_risk_block(drivers),
            "sentiment": _sentiment_from_api(drivers),
            "summary": raw.get("narrative")
            or f"Prédiction API pour {meta['race']} (round {meta['round']}).",
            "strategy": raw.get("strategy"),
            "prediction_meta": raw.get("prediction_meta"),
            "generated_at": raw.get("generated_at"),
        }
        races_out.append(race_doc)

        preds_for_evolve = [
            {
                "driver_id": p["driver_id"],
                "expected_position": p["expected_position"],
            }
            for p in predictions
        ]
        grid_order = evolve_grid(preds_for_evolve, idx)

    return {
        "meta": {
            "season": season,
            "source": "live_api",
            "base_url": base_url,
            "note": "Grille course suivante = tri expected_position + permutation midfield (evolve_grid).",
        },
        "races": races_out,
    }


def main() -> None:
    p = argparse.ArgumentParser(
        description="Chaîne /predict/full sur 5 GP 2026.")
    p.add_argument(
        "--base-url",
        default="http://127.0.0.1:8000",
        help="URL racine de l'API f1bets",
    )
    p.add_argument("--season", type=int, default=2026)
    p.add_argument(
        "--output",
        type=Path,
        default=Path("examples/api_simulation_2026_5gp.json"),
        help="Fichier JSON de sortie (relatif au package f1bets)",
    )
    args = p.parse_args()

    root = Path(__file__).resolve().parents[1]
    out_path = args.output
    if not out_path.is_absolute():
        out_path = root / out_path
    out_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        r = requests.get(args.base_url.rstrip("/") + "/health", timeout=5)
        r.raise_for_status()
    except Exception as e:
        print(f"Erreur health check: {e}", file=sys.stderr)
        sys.exit(1)

    doc = run_chain(args.base_url, args.season)
    out_path.write_text(json.dumps(
        doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Écrit {out_path}")


if __name__ == "__main__":
    main()
