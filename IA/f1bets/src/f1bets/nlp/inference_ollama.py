import json
from typing import Any

import requests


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

    def generate_narrative(self, context: str, max_length: int = 200) -> str:
        if not self._check_ollama_available():
            return f"Contexte analysé : {context}. Ollama n'est pas disponible pour le moment."

        prompt = f"""
Contexte F1 saison 2025: {context}

Rédigez une analyse de commentateur F1. Ton factuel, mentionnez favoris et potentielles surprises. En français."""



        try:
            payload = {
                "model": self.model_name,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.6,
                    "num_predict": 500,
                }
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
        context = f"Grand Prix {season}, manche {round_}. "
        context += f"Prédictions principales : {predictions.get('top3', [])}."
        return self.generate_narrative(context)

    def generate_race_brief(self, predictions: dict[str, Any]) -> str:
        """Résumé structuré à partir des sorties ML (probas, DNF, reco)."""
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
