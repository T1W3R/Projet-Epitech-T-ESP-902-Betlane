import json
import logging
import re
from typing import Any

import requests

logger = logging.getLogger(__name__)


def _ollama_user_prompt(context: str, *, max_sentences: int = 5) -> str:
    """Consignes serrées : évite 2025 figé, délires biographiques et textes « présentateur TV »."""
    ctx = (context or "").strip()
    years = [int(y) for y in re.findall(r"\b(20[0-9]{2})\b", ctx)]
    season_line = (
        f"L'année de référence dans ce contexte est {max(years)}."
        if years
        else "Utilise uniquement les dates/saisons explicitement présentes dans le CONTEXTE."
    )
    return f"""Tu es analyste F1. Réponds UNIQUEMENT en français.

{season_line}

Règles strictes :
- Base-toi exclusivement sur les noms, équipes, probabilités et intitulés fournis dans le CONTEXTE.
- N'invente aucune nationalité, anecdote, résultat de course passée, ni titre racoleur (« édition explosive », etc.).
- Ne mélange pas une saison avec une autre : si le contexte dit 2026, ne parle pas de 2025 comme saison « à venir ».
- Maximum {max_sentences} phrases courtes, ton sobre (type presse sportive), pas d'introduction « Bonjour les fans ».
- Ne termine pas par des chiffres isolés, listes numérotées vides ou répétitions (« 1 1 1 »).

CONTEXTE F1 :
{ctx}

Analyse : qui ressort comme favori selon les données, incertitude du modèle, prudence pour les paris. Pas d'autres faits."""


def _simple_narrative() -> Any:
    from f1bets.nlp.inference_simple import F1NarrativeGenerator

    return F1NarrativeGenerator()


class F1NarrativeGenerator:
    def __init__(self, model_name: str = "gpt-oss:20b", base_url: str = "http://localhost:11434"):
        self.model_name = model_name
        self.base_url = base_url
        self.api_url = f"{base_url}/api/generate"
        self.model_loaded = True

    def _check_ollama_available(self) -> bool:
        try:
            response = requests.get(f"{self.base_url}/api/tags", timeout=2)
            return response.status_code == 200
        except (requests.RequestException, OSError):
            return False

    def generate_narrative(self, context: str, max_length: int = 512) -> str:
        if not self._check_ollama_available():
            logger.debug("Ollama indisponible — narratif via inference_simple")
            return _simple_narrative().generate_narrative(context, max_length=max_length)

        max_sentences = 8 if max_length >= 600 else 5
        prompt = _ollama_user_prompt(context, max_sentences=max_sentences)

        try:
            payload = {
                "model": self.model_name,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.35,
                    "num_predict": min(900, max(220, max_length * 2)),
                },
            }

            response = requests.post(self.api_url, json=payload, timeout=30)

            if response.status_code == 200:
                result = response.json()
                narrative = result.get("response", "").strip()
                if narrative:
                    return narrative
                return "Impossible de générer une analyse pour ce contexte."
            else:
                return f"Erreur lors de la requête vers Ollama : {response.status_code}"

        except requests.exceptions.Timeout:
            return "La génération de l'analyse a expiré. Veuillez réessayer."
        except requests.exceptions.ConnectionError:
            return "Impossible de se connecter à Ollama. Assurez-vous que le service est démarré."
        except Exception as e:
            return f"Une erreur est survenue lors de la génération : {str(e)}"

    def analyze_race(self, season: int, round_: int, predictions: dict) -> str:
        if not self._check_ollama_available():
            return _simple_narrative().analyze_race(season, round_, predictions)
        context = f"Grand Prix {season}, manche {round_}. "
        context += f"Prédictions principales : {predictions.get('top3', [])}."
        return self.generate_narrative(context)

    def generate_race_brief(self, predictions: dict[str, Any]) -> str:
        """Résumé structuré à partir des sorties ML (probas, DNF, reco)."""
        if not self._check_ollama_available():
            return _simple_narrative().generate_race_brief(predictions)

        drivers = predictions.get("drivers") or []
        slim = []
        for d in sorted(
            drivers,
            key=lambda x: float(x.get("podium_prob", 0)),
            reverse=True,
        )[:8]:
            rs = d.get("recommendation_scores") or {}
            slim.append(
                {
                    "pilote": d.get("name"),
                    "podium": round(float(d.get("podium_prob", 0)), 3),
                    "top10": round(float(d.get("top10_prob", 0)), 3),
                    "dnf": round(float(d.get("dnf_prob", 0)), 3),
                    "pos_attendue": round(float(d.get("expected_position", 0)), 2),
                    "score_basic": round(float(rs.get("basic", 0)), 3),
                }
            )
        bloc = json.dumps(slim, ensure_ascii=False, indent=2)
        season = predictions.get("season", "")
        rnd = predictions.get("round", "")
        ctx = f"""Données modèle (JSON) :
{bloc}

Consignes :
- Analyse globale (3-4 phrases)
- Pilotes à surveiller (2-3 noms + raison courte)
- Risques (fiabilité, météo si connue, incertitude)
- Opportunités (valeur relative vs probas)
Ton : clair, actionnable, sans langue de bois. GP saison {season} manche {rnd}. Français."""
        return self.generate_narrative(ctx, max_length=800)


def run() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--context", type=str, required=True)
    parser.add_argument("--model", type=str, default="gpt-oss:20b")
    args = parser.parse_args()

    generator = F1NarrativeGenerator(args.model)
    narrative = generator.generate_narrative(args.context)
    print(narrative)


if __name__ == "__main__":
    run()
