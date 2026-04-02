#!/usr/bin/env python3
"""
Enchaîne 5 appels `POST /predict/future` (saison 2026, rounds 1–5) avec entrées
`FutureEntry` (grille, qual, météo, circuit, écurie). Après chaque tour, la grille
suivante est dérivée via `evolve_grid` (comme la simulation statique).

`/predict/future` ne renvoie que podium et top10 : ce script complète le schéma
`examples/simulation_2026_5gp.json` avec des dérivées documentées (win, DNF,
position attendue, scores basic/hybrid/advanced, sentiment, résumé).

Usage:
  # Sans API (mock des probas podium/top10)
  python3 scripts/run_season_future_chain.py --mock \\
      --output examples/future_chain_mock_2026_5gp.json

  # Contre l'API locale
  python3 scripts/run_season_future_chain.py --base-url http://127.0.0.1:8000 \\
      --output examples/future_chain_api_2026_5gp.json
"""

from __future__ import annotations
from _simulation_2026_data import (
    DRIVERS_BASE_ORDER,
    RACE_META,
    _advanced_score,
    _basic_score,
    _dnf_rationale,
    _hybrid_score,
    _narrative_summary,
    _sentiment_block,
    _top_n_by_score,
    evolve_grid,
)

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))


DRIVER_TEAM: dict[str, str] = {d: t for d, _, t in DRIVERS_BASE_ORDER}
DRIVER_NAME: dict[str, str] = {d: n for d, n, _ in DRIVERS_BASE_ORDER}

# Priors DNF heuristiques (complément au modèle — /predict/future seul n’a pas DNF)
_DNF_TEAM_BASE: dict[str, float] = {
    "red_bull": 0.045,
    "mclaren": 0.048,
    "ferrari": 0.055,
    "mercedes": 0.05,
    "rb": 0.09,
    "williams": 0.1,
    "audi": 0.085,
    "haas": 0.095,
    "alpine": 0.09,
    "aston_martin": 0.08,
    "cadillac": 0.11,
}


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


def _mock_future_items(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Simule la réponse `/predict/future` sans serveur (podium/top10 cohérents avec la grille)."""
    items: list[dict[str, Any]] = []
    n = len(entries)
    for e in entries:
        g = int(e["grid"])
        # Plus haut en grille → meilleures probas
        t = (n - g + 1) / max(n, 1)
        proba_top10 = min(0.97, 0.22 + 0.72 * t)
        proba_podium = min(0.92, proba_top10 * (0.32 + 0.55 * t))
        items.append(
            {
                "driver_id": str(e["driver_id"]),
                "proba_podium": round(proba_podium, 4),
                "proba_top10": round(proba_top10, 4),
            }
        )
    return items


def _dnf_heuristic(
    driver_id: str,
    team: str,
    grid: int,
    rain_bool: int,
) -> float:
    base = _DNF_TEAM_BASE.get(team, 0.09)
    tail = max(0.0, (grid - 12) * 0.004)
    wet = 0.035 * rain_bool
    rookie = 0.025 if driver_id in (
        "hadjar", "bearman", "bortoleto", "antonelli") else 0.0
    return float(min(0.45, base + tail + wet + rookie))


def _win_probs_from_podium(
    driver_podium: list[tuple[str, float]],
    temperature: float = 1.35,
) -> dict[str, float]:
    """Softmax sur log(podium) pour obtenir des probas de victoire sommant ~1."""
    if not driver_podium:
        return {}
    logits = [math.log(max(p, 1e-6)) / temperature for _, p in driver_podium]
    m = max(logits)
    exps = [math.exp(l - m) for l in logits]
    s = sum(exps) or 1.0
    return {
        did: exps[i] / s for i, (did, _) in enumerate(driver_podium)
    }


def _expected_positions(
    entries: list[dict[str, Any]],
    proba_podium: dict[str, float],
    proba_top10: dict[str, float],
) -> dict[str, float]:
    """Mélange rang par podium et position qualif + pénalité si faible top10 (cible ~1–20)."""
    order = sorted(proba_podium.keys(), key=lambda d: -proba_podium[d])
    rank = {d: i + 1 for i, d in enumerate(order)}
    out: dict[str, float] = {}
    for e in entries:
        did = str(e["driver_id"])
        g = int(e["grid"])
        r = rank.get(did, 10)
        pt = proba_top10.get(did, 0.3)
        slip = (1.0 - pt) * 2.0
        raw = 0.5 * r + 0.5 * g + slip
        out[did] = float(max(1.0, min(20.0, raw)))
    return out


def _build_predictions_from_future(
    entries: list[dict[str, Any]],
    items: list[dict[str, Any]],
    meta: dict[str, Any],
) -> list[dict[str, Any]]:
    by_id = {str(x["driver_id"]): x for x in items}
    podium_pairs: list[tuple[str, float]] = []
    proba_podium: dict[str, float] = {}
    proba_top10: dict[str, float] = {}

    for e in entries:
        did = str(e["driver_id"])
        row = by_id.get(did)
        if row is None:
            pp, pt = 0.05, 0.2
        else:
            pp = float(row.get("proba_podium", 0.05))
            pt = float(row.get("proba_top10", 0.2))
        proba_podium[did] = pp
        proba_top10[did] = pt
        podium_pairs.append((did, pp))

    win = _win_probs_from_podium(podium_pairs)
    exp_pos = _expected_positions(entries, proba_podium, proba_top10)
    rain = int(meta["rain_bool"])

    preds: list[dict[str, Any]] = []
    for e in entries:
        did = str(e["driver_id"])
        g = int(e["grid"])
        team = str(e["constructor_id"])
        pd = round(
            _dnf_heuristic(did, team, g, rain),
            4,
        )
        preds.append(
            {
                "driver_id": did,
                "name": DRIVER_NAME.get(did, did),
                "grid": g,
                "proba_win": round(float(win.get(did, 0.0)), 4),
                "proba_podium": round(proba_podium[did], 4),
                "proba_top10": round(proba_top10[did], 4),
                "proba_dnf": pd,
                "expected_position": round(float(exp_pos[did]), 2),
            }
        )
    return preds


def _volatility(meta: dict[str, Any], grid: int) -> float:
    w = 0.1 if meta["weather"] == "wet" else 0.06 if meta["weather"] == "mixed" else 0.04
    return min(0.45, w + grid / 200.0)


def _race_document(
    idx: int,
    meta: dict[str, Any],
    entries: list[dict[str, Any]],
    future_items: list[dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    preds = _build_predictions_from_future(entries, future_items, meta)

    scored_rows: list[dict[str, Any]] = []
    for p in preds:
        b = _basic_score(p["proba_top10"], p["proba_podium"])
        h = _hybrid_score(b, int(p["grid"]), float(p["proba_dnf"]))
        vol = _volatility(meta, int(p["grid"]))
        a = _advanced_score(b, float(p["proba_dnf"]), vol)
        scored_rows.append(
            {
                **p,
                "proba_win": p["proba_win"],
                "proba_podium": p["proba_podium"],
                "proba_top10": p["proba_top10"],
                "proba_dnf": p["proba_dnf"],
                "scores": {"basic": b, "hybrid": h, "advanced": a},
            }
        )

    basic_rank = _top_n_by_score(
        [(r["driver_id"], r["scores"]["basic"]) for r in scored_rows]
    )
    hybrid_rank = _top_n_by_score(
        [(r["driver_id"], r["scores"]["hybrid"]) for r in scored_rows]
    )
    adv_rank = _top_n_by_score(
        [(r["driver_id"], r["scores"]["advanced"]) for r in scored_rows]
    )

    dnf_risk = sorted(
        [
            {
                "driver_id": r["driver_id"],
                "proba_dnf": r["proba_dnf"],
                "rationale": _dnf_rationale(r["driver_id"], idx, meta),
            }
            for r in scored_rows
        ],
        key=lambda x: -float(x["proba_dnf"]),
    )[:8]

    sentiment = _sentiment_block(idx, scored_rows)
    summary = _narrative_summary(idx, meta, basic_rank[0]["driver_id"])

    race_doc = {
        "race": meta["race"],
        "round": meta["round"],
        "circuit_id": meta["circuit_id"],
        "weather": meta["weather"],
        "rain_bool": meta["rain_bool"],
        "incidents_note": meta["incidents"],
        "predictions": [
            {
                "driver_id": p["driver_id"],
                "name": p["name"],
                "grid": p["grid"],
                "proba_win": p["proba_win"],
                "proba_podium": p["proba_podium"],
                "proba_top10": p["proba_top10"],
                "proba_dnf": p["proba_dnf"],
                "expected_position": p["expected_position"],
            }
            for p in preds
        ],
        "top_picks": {
            "basic": basic_rank,
            "hybrid": hybrid_rank,
            "advanced": adv_rank,
        },
        "dnf_risk": dnf_risk,
        "sentiment": sentiment,
        "summary": summary,
    }
    return race_doc, preds


def fetch_predict_future(
    base_url: str,
    season: int,
    round_: int,
    entries: list[dict[str, Any]],
    *,
    timeout: float = 120.0,
) -> list[dict[str, Any]]:
    import requests

    url = base_url.rstrip("/") + "/predict/future"
    payload = {"season": season, "round": round_, "entries": entries}
    r = requests.post(url, json=payload, timeout=timeout)
    r.raise_for_status()
    data = r.json()
    return list(data.get("items") or [])


def run_chain(
    *,
    base_url: str | None,
    season: int,
    use_mock: bool,
) -> dict[str, Any]:
    grid_order = [d[0] for d in DRIVERS_BASE_ORDER]
    races_out: list[dict[str, Any]] = []

    for idx, meta in enumerate(RACE_META):
        entries = _entries_for_grid(
            grid_order,
            meta["circuit_id"],
            int(meta["rain_bool"]),
        )
        if use_mock:
            future_items = _mock_future_items(entries)
        else:
            assert base_url is not None
            future_items = fetch_predict_future(
                base_url,
                season,
                int(meta["round"]),
                entries,
            )

        race_doc, preds_for_evolve = _race_document(
            idx, meta, entries, future_items)
        races_out.append(race_doc)

        evolve_input = [
            {
                "driver_id": p["driver_id"],
                "expected_position": p["expected_position"],
            }
            for p in preds_for_evolve
        ]
        grid_order = evolve_grid(evolve_input, idx)

    methodology = {
        "basic": "0.6 * proba_top10 + 0.4 * proba_podium",
        "hybrid": "basic + bonus grille (21-g)*0.004 - 0.2 * proba_dnf",
        "advanced": "basic - 0.35*dnf - 0.12*volatilité_scénario",
    }
    derived = (
        "proba_win: softmax(log(proba_podium), T=1.35). "
        "proba_dnf: heuristique écurie + queue de grille + pluie + rookies. "
        "expected_position: clamp(1,20, 0.5*rang_podium + 0.5*grille + 2*(1-p_top10))."
    )

    meta_doc: dict[str, Any] = {
        "season": season,
        "description": (
            "Chaîne /predict/future sur 5 GP ; champs win/DNF/expected_position "
            "complétés par heuristiques (voir meta.derived_fields)."
        ),
        "methodology": methodology,
        "derived_fields": derived,
        "source": "mock" if use_mock else "predict/future",
    }
    if not use_mock and base_url:
        meta_doc["base_url"] = base_url
    meta_doc["note"] = (
        "Grille suivante : evolve_grid(expected_position) comme simulation_2026_5gp.json."
    )

    return {"meta": meta_doc, "races": races_out}


def main() -> None:
    p = argparse.ArgumentParser(
        description="Chaîne 5× POST /predict/future + export JSON (schéma simulation)."
    )
    p.add_argument(
        "--base-url",
        default="http://127.0.0.1:8000",
        help="URL API (ignoré si --mock)",
    )
    p.add_argument(
        "--mock",
        action="store_true",
        help="Ne pas appeler l'API ; simuler les probas podium/top10.",
    )
    p.add_argument("--season", type=int, default=2026)
    p.add_argument(
        "--output",
        type=Path,
        default=Path("examples/future_chain_2026_5gp.json"),
        help="Chemin sortie (relatif à IA/f1bets si non absolu)",
    )
    args = p.parse_args()

    root = Path(__file__).resolve().parents[1]
    out_path = args.output if args.output.is_absolute() else root / args.output
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if not args.mock:
        import requests

        try:
            r = requests.get(args.base_url.rstrip("/") + "/health", timeout=5)
            r.raise_for_status()
        except Exception as e:
            print(f"Health check échoué : {e}", file=sys.stderr)
            print("Utilisez --mock pour générer sans API.", file=sys.stderr)
            sys.exit(1)

    doc = run_chain(
        base_url=None if args.mock else args.base_url,
        season=args.season,
        use_mock=args.mock,
    )
    out_path.write_text(
        json.dumps(doc, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Écrit {out_path}")


if __name__ == "__main__":
    main()
