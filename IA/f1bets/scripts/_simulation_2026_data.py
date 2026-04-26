"""Données de référence pour la simulation statique 2026 (5 GP) — scénario démo cohérent."""

from __future__ import annotations

import json
from pathlib import Path

# Grille de base (ordre qualif type début saison 2026)
DRIVERS_BASE_ORDER: list[tuple[str, str, str]] = [
    ("max_verstappen", "Max Verstappen", "red_bull"),
    ("norris", "Lando Norris", "mclaren"),
    ("leclerc", "Charles Leclerc", "ferrari"),
    ("piastri", "Oscar Piastri", "mclaren"),
    ("russell", "George Russell", "mercedes"),
    ("hamilton", "Lewis Hamilton", "ferrari"),
    ("antonelli", "Kimi Antonelli", "mercedes"),
    ("lawson", "Liam Lawson", "rb"),
    ("albon", "Alexander Albon", "williams"),
    ("stroll", "Lance Stroll", "aston_martin"),
    ("hulkenberg", "Nico Hulkenberg", "audi"),
    ("ocon", "Esteban Ocon", "haas"),
    ("gasly", "Pierre Gasly", "alpine"),
    ("hadjar", "Isack Hadjar", "red_bull"),
    ("bearman", "Oliver Bearman", "haas"),
    ("bortoleto", "Gabriel Bortoleto", "audi"),
    ("sainz", "Carlos Sainz", "williams"),
    ("colapinto", "Franco Colapinto", "alpine"),
    ("alonso", "Fernando Alonso", "aston_martin"),
    ("bottas", "Valtteri Bottas", "cadillac"),
]

RACE_META = [
    {
        "race": "Bahreïn",
        "round": 1,
        "circuit_id": "3",
        "weather": "dry",
        "rain_bool": 0,
        "incidents": "Safety car lap 32-36; DNF: bottas (surpression frein), hadjar (contact)",
    },
    {
        "race": "Arabie saoudite",
        "round": 2,
        "circuit_id": "77",
        "weather": "dry",
        "rain_bool": 0,
        "incidents": "Mur des champions activé; DNF: stroll (accrochage), ocon (fuite hydraulique)",
    },
    {
        "race": "Australie",
        "round": 3,
        "circuit_id": "1",
        "weather": "mixed",
        "rain_bool": 0,
        "incidents": "Qualifs humides, course sèche; DNF: alonso (MGU-K), bortoleto (sortie de piste)",
    },
    {
        "race": "Japon",
        "round": 4,
        "circuit_id": "22",
        "weather": "dry",
        "rain_bool": 0,
        "incidents": "DNF rare; pressure élevée sur dépassements",
    },
    {
        "race": "Chine",
        "round": 5,
        "circuit_id": "17",
        "weather": "wet",
        "rain_bool": 1,
        "incidents": "Pluie intermédiaire; SC virtuelle; DNF: gasly (aquaplaning), lawson (erreur pilote)",
    },
]


def _basic_score(p_top10: float, p_podium: float) -> float:
    return round(0.6 * p_top10 + 0.4 * p_podium, 4)


def _hybrid_score(basic: float, grid_pos: int, p_dnf: float) -> float:
    bonus = max(0.0, (21 - grid_pos) * 0.004)
    malus = 0.2 * p_dnf
    return round(basic + bonus - malus, 4)


def _advanced_score(basic: float, p_dnf: float, volatility: float) -> float:
    """Utilité risque/récompense simplifiée (démo)."""
    return round(basic - 0.35 * p_dnf - 0.12 * volatility, 4)


def _top_n_by_score(items: list[tuple[str, float]], n: int = 10) -> list[dict]:
    ranked = sorted(items, key=lambda x: -x[1])
    return [{"driver_id": d, "score": s} for d, s in ranked[:n]]


def build_predictions_for_race(
    idx: int,
    grid_order: list[str],
) -> tuple[list[dict], dict[str, int]]:
    """Probabilités scénarisées (démo hedge fund) — évoluent avec idx et la grille."""
    pos_map = {did: i + 1 for i, did in enumerate(grid_order)}

    # Priors par « vague » de grille
    def pack(did: str, pw: float, pp: float, pt: float, pd: float, ep: float, vol: float):
        g = pos_map[did]
        b = _basic_score(pt, pp)
        h = _hybrid_score(b, g, pd)
        a = _advanced_score(b, pd, vol)
        return {
            "driver_id": did,
            "name": next(n for d, n, _ in DRIVERS_BASE_ORDER if d == did),
            "grid": g,
            "proba_win": round(pw, 4),
            "proba_podium": round(pp, 4),
            "proba_top10": round(pt, 4),
            "proba_dnf": round(pd, 4),
            "expected_position": round(ep, 2),
            "scores": {"basic": b, "hybrid": h, "advanced": a},
        }

    # Ajustements par course
    if idx == 0:
        preds = []
        for did in grid_order:
            g = pos_map[did]
            if did == "max_verstappen":
                preds.append(pack(did, 0.24, 0.58, 0.94, 0.04, 2.1, 0.15))
            elif did == "norris":
                preds.append(pack(did, 0.19, 0.52, 0.91, 0.05, 2.8, 0.18))
            elif did == "leclerc":
                preds.append(pack(did, 0.14, 0.45, 0.88, 0.06, 3.4, 0.2))
            elif did == "piastri":
                preds.append(pack(did, 0.12, 0.42, 0.86, 0.05, 4.0, 0.17))
            elif g <= 10:
                pw = 0.04 - 0.002 * g
                preds.append(
                    pack(did, max(0.01, pw), 0.22, 0.72,
                         0.08, 6.5 + g * 0.35, 0.22)
                )
            else:
                preds.append(
                    pack(did, 0.01, 0.08, 0.35, 0.14, 12.0 + g * 0.4, 0.28)
                )
    elif idx == 1:
        preds = []
        for did in grid_order:
            g = pos_map[did]
            if did == "norris":
                preds.append(pack(did, 0.22, 0.55, 0.93, 0.04, 2.0, 0.16))
            elif did == "max_verstappen":
                preds.append(pack(did, 0.2, 0.5, 0.9, 0.05, 2.6, 0.17))
            elif did == "piastri":
                preds.append(pack(did, 0.16, 0.48, 0.89, 0.05, 3.2, 0.18))
            elif g <= 10:
                preds.append(
                    pack(
                        did,
                        0.05,
                        0.25,
                        0.7,
                        0.09 if did in ("stroll", "ocon") else 0.07,
                        6.0 + g * 0.4,
                        0.24,
                    )
                )
            else:
                preds.append(pack(did, 0.01, 0.07, 0.32,
                             0.15, 13.0 + g * 0.35, 0.3))
    elif idx == 2:
        preds = []
        for did in grid_order:
            g = pos_map[did]
            if did == "piastri":
                preds.append(pack(did, 0.21, 0.54, 0.92, 0.04, 2.2, 0.14))
            elif did == "norris":
                preds.append(pack(did, 0.18, 0.5, 0.9, 0.05, 2.9, 0.16))
            elif did == "max_verstappen":
                preds.append(pack(did, 0.17, 0.48, 0.88, 0.06, 3.5, 0.19))
            elif g <= 10:
                preds.append(pack(did, 0.04, 0.24, 0.74,
                             0.08, 6.2 + g * 0.38, 0.23))
            else:
                preds.append(
                    pack(
                        did,
                        0.01,
                        0.09,
                        0.38,
                        0.16 if did in ("alonso", "bortoleto") else 0.12,
                        11.5 + g * 0.45,
                        0.29,
                    )
                )
    elif idx == 3:
        preds = []
        for did in grid_order:
            g = pos_map[did]
            if did == "max_verstappen":
                preds.append(pack(did, 0.26, 0.6, 0.95, 0.03, 1.8, 0.12))
            elif did == "norris":
                preds.append(pack(did, 0.17, 0.49, 0.9, 0.04, 3.0, 0.15))
            elif did == "leclerc":
                preds.append(pack(did, 0.15, 0.46, 0.87, 0.05, 3.8, 0.18))
            elif g <= 10:
                preds.append(pack(did, 0.035, 0.22, 0.75,
                             0.06, 6.8 + g * 0.32, 0.2))
            else:
                preds.append(pack(did, 0.01, 0.06, 0.3,
                             0.11, 12.5 + g * 0.38, 0.25))
    else:  # Chine pluie
        preds = []
        for did in grid_order:
            g = pos_map[did]
            if did == "leclerc":
                preds.append(pack(did, 0.2, 0.53, 0.9, 0.07, 2.4, 0.25))
            elif did == "max_verstappen":
                preds.append(pack(did, 0.18, 0.48, 0.86, 0.08, 3.1, 0.28))
            elif did == "norris":
                preds.append(pack(did, 0.14, 0.44, 0.84, 0.09, 3.9, 0.3))
            elif g <= 10:
                extra_dnf = 0.04 if did in ("gasly", "lawson") else 0
                preds.append(
                    pack(
                        did,
                        0.03,
                        0.2,
                        0.68,
                        0.11 + extra_dnf,
                        6.5 + g * 0.42,
                        0.32,
                    )
                )
            else:
                preds.append(pack(did, 0.01, 0.08, 0.36,
                             0.16, 11.0 + g * 0.5, 0.35))

    return preds, pos_map


def evolve_grid(prev_predictions: list[dict], rng_shift: int) -> list[str]:
    """Nouvelle grille : tri sur expected_position + petite permutation midfield."""
    sorted_ids = sorted(
        prev_predictions,
        key=lambda p: p["expected_position"],
    )
    order = [p["driver_id"] for p in sorted_ids]
    # Midfield 8-14 : légère permutation cyclique pour simuler Q3 serré
    mid = order[7:14]
    if rng_shift % 2 == 1:
        mid = mid[1:] + mid[:1]
    return order[:7] + mid + order[14:]


def build_full_document() -> dict:
    out: dict = {
        "meta": {
            "season": 2026,
            "description": "Simulation démo : probabilités et récits sont des scénarios cohérents (pas les sorties live des modèles joblib).",
            "methodology": {
                "basic": "0.6 * proba_top10 + 0.4 * proba_podium",
                "hybrid": "basic + bonus grille (21-g)*0.004 - 0.2 * proba_dnf",
                "advanced": "basic - 0.35*dnf - 0.12*volatilité_scénario",
            },
        },
        "races": [],
    }

    grid_order = [d[0] for d in DRIVERS_BASE_ORDER]

    for idx, meta in enumerate(RACE_META):
        preds, _ = build_predictions_for_race(idx, grid_order)
        basic_rank = _top_n_by_score(
            [(p["driver_id"], p["scores"]["basic"]) for p in preds])
        hybrid_rank = _top_n_by_score(
            [(p["driver_id"], p["scores"]["hybrid"]) for p in preds])
        adv_rank = _top_n_by_score(
            [(p["driver_id"], p["scores"]["advanced"]) for p in preds])

        dnf_risk = sorted(
            [
                {
                    "driver_id": p["driver_id"],
                    "proba_dnf": p["proba_dnf"],
                    "rationale": _dnf_rationale(p["driver_id"], idx, meta),
                }
                for p in preds
            ],
            key=lambda x: -x["proba_dnf"],
        )[:8]

        sentiment = _sentiment_block(idx, preds)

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
        out["races"].append(race_doc)

        grid_order = evolve_grid(preds, idx)

    return out


def _dnf_rationale(did: str, idx: int, meta: dict) -> str:
    parts = []
    if meta["weather"] == "wet":
        parts.append("Météo humide → erreurs et aquaplaning")
    if did in ("hadjar", "bearman", "bortoleto"):
        parts.append("Pression rookie / équipe en courbe d'apprentissage")
    if did in ("alonso", "bottas"):
        parts.append(
            "Fiabilité power unit historiquement plus exposée en course longue")
    if idx == 1 and did in ("stroll", "ocon"):
        parts.append("Circuit muraille + trafic qualif")
    if not parts:
        parts.append("Exposition statistique incidents / dégâts mineurs")
    return "; ".join(parts)


def _sentiment_block(idx: int, preds: list[dict]) -> dict:
    top = max(preds, key=lambda p: p["proba_win"])
    headlines = [
        "Mercedes confirme le rythme en qualifs; question marks sur la course longue.",
        "McLaren maximise les updates aéro à Jeddah; Verstappen limite les dégâts.",
        "Piastri capitalise sur une fenêtre météo en qualif; consensus analystes bullish.",
        "Red Bull retrouve l'équilibre haute vitesse à Suzuka.",
        "Ferrari surclasse en intermédiaires; narratif média très positif pour Leclerc.",
    ]
    scores = {
        p["driver_id"]: round(
            0.5 + 0.4 * p["proba_podium"] - 0.2 * p["proba_dnf"], 3)
        for p in preds
    }
    return {
        "headline": headlines[idx],
        "winner_narrative_focus": top["driver_id"],
        "driver_sentiment_score": scores,
        "next_race_impact": "Ajustement à la marge des priors podium (+/- 0.02) selon exposition média et confiance équipe.",
    }


def _narrative_summary(idx: int, meta: dict, basic_fav: str) -> str:
    snippets = [
        (
            "Résumé : course au rythme contrôlé, undercut sur SC. "
            "Analyse : dégradation pneus arrière clé. Surprise : remontée McLaren depuis le milieu de grille. "
            "Déception : Ferrari en sous-équilibre méca. Conseil suivant : privilégier pilotes avec bon historique thermique."
        ),
        (
            "Résumé : qualifs serrées, DNF multiples au milieu. "
            "Stratégie : 1 arrêt dominant, risque SC faible. Surprise : Piastri en pole de confiance bookmaker. "
            "Déception : Aston en panne de rythme pur. Conseil : augmenter poids hybrid sur McLaren pour Melbourne."
        ),
        (
            "Résumé : grip évolutif, fenêtre qualif décisive. "
            "Stratégie : gestion pneus inter/slick. Surprise : Piastri leader attendu. "
            "Déception : Alonso retiré pour fiabilité. Conseil : réduire exposition DNF Alpine/Aston avant Suzuka."
        ),
        (
            "Résumé : Red Bull redevient référence 130R/Spoon. "
            "Stratégie : minimum d'arrêts, trafic R1. Surprise : Leclerc proche mais pas suffisant. "
            "Déception : Williams hors points. Conseil : Chine = loterie pluie → baisser levier sur favoris sec."
        ),
        (
            "Résumé : pluie intermittente, SC virtuelle. "
            "Stratégie : timing inters. Surprise : Ferrari meilleure lecture météo. "
            "Déception : Gasly et Lawson hors cadre. Conseil : Miami = reset aéro; ré-équilibrer basic vs advanced."
        ),
    ]
    return (
        f"[Favori modèle basic : {basic_fav}] "
        + snippets[idx]
        + f" Événements notés : {meta['incidents']}."
    )


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    path = root / "examples" / "simulation_2026_5gp.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = build_full_document()
    path.write_text(json.dumps(doc, ensure_ascii=False,
                    indent=2), encoding="utf-8")
    print(f"Wrote {path}")


if __name__ == "__main__":
    main()
