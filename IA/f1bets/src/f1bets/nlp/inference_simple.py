from __future__ import annotations

from typing import Any


class F1NarrativeGenerator:
    def __init__(self) -> None:
        self.model_loaded = False

    def generate_narrative(self, context: str, max_length: int = 512) -> str:
        _ = max_length
        if "Verstappen" in context or "Red Bull" in context:
            return (
                "Verstappen et Red Bull dominent actuellement le championnat avec une "
                "voiture performante et fiable. Les chances de podium sont élevées."
            )
        if "Hamilton" in context or "Mercedes" in context:
            return (
                "Hamilton et Mercedes ont montré des progrès récents. Leur expérience "
                "pourrait créer des surprises, notamment en qualifications."
            )
        if "Ferrari" in context or "Leclerc" in context:
            return (
                "Ferrari est compétitive cette saison mais manque de régularité. "
                "Leclerc excelle en qualifications sur les circuits rapides."
            )
        return (
            f"Analyse du contexte: {context}. Les équipes sont compétitives avec des "
            "performances variables selon les circuits."
        )

    def analyze_race(
        self, season: int, round_: int, predictions: dict[str, Any]
    ) -> str:
        context = (
            f"GP {season} Round {round_}. "
            f"Top predictions: {predictions.get('top3', [])}."
        )
        return self.generate_narrative(context)

    def generate_race_brief(self, predictions: dict[str, Any]) -> str:
        drivers = predictions.get("drivers") or []
        season = predictions.get("season", "")
        rnd = predictions.get("round", "")
        if not drivers:
            return f"GP {season} manche {rnd} : pas de prédictions pilotes fournies."
        top = sorted(
            drivers,
            key=lambda d: float(d.get("podium_prob", 0)),
            reverse=True,
        )[:5]
        lines = [
            f"### Synthèse GP {season} / R{rnd}",
            "**Favoris podium (probas modèle)** : "
            + ", ".join(
                f"{d.get('name')} ({float(d.get('podium_prob', 0)):.0%})"
                for d in top[:3]
            ),
        ]
        risks = sorted(drivers, key=lambda d: float(d.get("dnf_prob", 0)), reverse=True)[
            :3
        ]
        lines.append(
            "**Risque DNF** : "
            + ", ".join(
                f"{d.get('name')} ({float(d.get('dnf_prob', 0)):.0%})" for d in risks
            )
        )
        opp = sorted(
            drivers,
            key=lambda d: float((d.get("recommendation_scores") or {}).get("advanced", 0)),
            reverse=True,
        )[:3]
        lines.append(
            "**Valeur (score advanced)** : "
            + ", ".join(
                f"{d.get('name')} ({float((d.get('recommendation_scores') or {}).get('advanced', 0)):.2f})"
                for d in opp
            )
        )
        return "\n".join(lines)
