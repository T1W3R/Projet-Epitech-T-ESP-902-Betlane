"""
Synthèse stratégique à partir des sorties modèle (favoris, outsiders, risque DNF, proxy value).
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from f1bets.constants import F1_POSITION_POINTS
from f1bets.reco.hybrid import expected_points_from_distribution


def _qual_baseline_points(qual_pos: float | None) -> float:
    if qual_pos is None or not np.isfinite(qual_pos):
        return 0.0
    q = int(round(float(qual_pos)))
    if 1 <= q <= 20:
        return float(F1_POSITION_POINTS[q - 1])
    return 0.0


def build_race_strategy_block(
    drivers: list[dict[str, Any]],
    *,
    sub: pd.DataFrame | None = None,
    top_n: int = 5,
) -> dict[str, Any]:
    """
    Construit un bloc JSON pour l'API : favoris (win), outsiders, DNF, value vs ordre quali.

    ``drivers`` doit contenir au minimum : driver_id, name, win_prob, podium_prob, dnf_prob,
    position_distribution, recommendation_scores (clé advanced).
    """
    if not drivers:
        return {
            "top_favorites": [],
            "outsiders": [],
            "dnf_risk": [],
            "value_hints": [],
        }

    qual_by_driver: dict[str, float] = {}
    if sub is not None and not sub.empty and "driver_id" in sub.columns:
        sq = sub.copy()
        sq["driver_id"] = sq["driver_id"].astype(str)
        for _, row in sq.iterrows():
            did = str(row["driver_id"])
            q = row.get("qual_pos")
            if q is None or (isinstance(q, float) and np.isnan(q)):
                q = row.get("grid")
            if q is not None and pd.notna(q):
                qual_by_driver[did] = float(q)

    n = len(drivers)

    def enriched(i: int) -> dict[str, Any]:
        d = drivers[i]
        did = str(d["driver_id"])
        dist = d.get("position_distribution") or {}
        ev = expected_points_from_distribution(dist) if dist else 0.0
        qb = _qual_baseline_points(qual_by_driver.get(did))
        value_proxy = float(ev - qb)
        return {
            **d,
            "_idx": i,
            "expected_points": ev,
            "value_proxy_vs_qual": value_proxy,
        }

    enriched_list = [enriched(i) for i in range(n)]

    by_win = sorted(enriched_list, key=lambda x: -x["win_prob"])
    top_favorites = [
        {
            "driver_id": str(x["driver_id"]),
            "name": str(x["name"]),
            "score": float(x["win_prob"]),
        }
        for x in by_win[:top_n]
    ]

    outsider_candidates = sorted(
        enriched_list,
        key=lambda x: -(float(x["podium_prob"]) - float(x["win_prob"])),
    )
    outsiders = []
    for x in outsider_candidates:
        wp = float(x["win_prob"])
        pp = float(x["podium_prob"])
        if pp < 0.08:
            continue
        outsiders.append(
            {
                "driver_id": str(x["driver_id"]),
                "name": str(x["name"]),
                "score": float(pp - wp),
            }
        )
        if len(outsiders) >= top_n:
            break

    by_dnf = sorted(enriched_list, key=lambda x: -float(x["dnf_prob"]))
    dnf_risk = [
        {
            "driver_id": str(x["driver_id"]),
            "name": str(x["name"]),
            "score": float(x["dnf_prob"]),
        }
        for x in by_dnf[:top_n]
    ]

    by_value = sorted(enriched_list, key=lambda x: -x["value_proxy_vs_qual"])
    value_hints = [
        {
            "driver_id": str(x["driver_id"]),
            "name": str(x["name"]),
            "score": float(x["value_proxy_vs_qual"]),
        }
        for x in by_value[:top_n]
    ]

    return {
        "top_favorites": top_favorites,
        "outsiders": outsiders,
        "dnf_risk": dnf_risk,
        "value_hints": value_hints,
    }
