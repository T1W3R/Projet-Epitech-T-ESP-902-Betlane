"""
F1 Sentiment Analyzer — Analyse de sentiments pour textes F1.

Deux approches :
1. Transformer HuggingFace (cardiffnlp/twitter-roberta-base-sentiment-latest)
2. Fallback rule-based avec dictionnaire F1
"""

import logging
import re
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)

# ── Dictionnaire F1 rule-based ──────────────────────────────────────────────

POSITIVE_KEYWORDS = {
    # Résultats positifs
    "win", "winner", "victory", "victoire", "podium", "pole", "champion",
    "championship", "fastest", "brilliant", "incredible", "amazing", "superb",
    "outstanding", "dominant", "dominate", "domination", "masterclass",
    "spectacular", "stunning", "triumph", "triomphe",
    # Performance
    "upgrade", "improvement", "progress", "fast", "quick", "speed",
    "competitive", "strong", "consistent", "reliable", "fiable",
    # Émotions positives
    "love", "great", "best", "excellent", "fantastic", "awesome",
    "impressive", "hero", "legend", "legendary", "bravo", "magnifique",
    "incroyable", "formidable", "génial",
}

NEGATIVE_KEYWORDS = {
    # Incidents
    "crash", "accident", "collision", "dnf", "retirement", "abandon",
    "penalty", "penalised", "penalized", "disqualified", "disqualification",
    "banned", "suspension", "incident",
    # Performance négative
    "slow", "terrible", "awful", "worst", "disaster", "catastrophe",
    "catastrophique", "disappointing", "disappointed", "frustrating",
    "struggling", "underperforming", "unreliable",
    # Problèmes techniques
    "failure", "breakdown", "problem", "issue", "mechanical", "engine",
    "gearbox", "puncture", "spin", "error", "mistake", "erreur",
    # Émotions négatives
    "hate", "angry", "furious", "disgrace", "shame", "pathetic",
    "ridiculous", "embarrassing", "nul", "décevant", "horrible",
}

NEUTRAL_MODIFIERS = {
    "maybe", "perhaps", "might", "could", "possibly", "potentially",
    "peut-être", "probablement",
}

# Pilotes F1 2024-2025
F1_DRIVERS = {
    "verstappen": "Max Verstappen",
    "hamilton": "Lewis Hamilton",
    "leclerc": "Charles Leclerc",
    "norris": "Lando Norris",
    "sainz": "Carlos Sainz",
    "russell": "George Russell",
    "piastri": "Oscar Piastri",
    "alonso": "Fernando Alonso",
    "gasly": "Pierre Gasly",
    "ocon": "Esteban Ocon",
    "stroll": "Lance Stroll",
    "tsunoda": "Yuki Tsunoda",
    "ricciardo": "Daniel Ricciardo",
    "hulkenberg": "Nico Hulkenberg",
    "bottas": "Valtteri Bottas",
    "zhou": "Guanyu Zhou",
    "magnussen": "Kevin Magnussen",
    "albon": "Alexander Albon",
    "sargeant": "Logan Sargeant",
    "perez": "Sergio Perez",
    "bearman": "Oliver Bearman",
    "lawson": "Liam Lawson",
    "colapinto": "Franco Colapinto",
    "doohan": "Jack Doohan",
    "antonelli": "Kimi Antonelli",
    "hadjar": "Isack Hadjar",
    "bortoleto": "Gabriel Bortoleto",
}

F1_TEAMS = {
    "red bull", "redbull", "mercedes", "ferrari", "mclaren",
    "aston martin", "alpine", "williams", "haas",
    "rb", "alphatauri", "alfa romeo", "sauber", "kick sauber",
}


class F1SentimentAnalyzer:
    """Analyseur de sentiments spécialisé F1."""

    def __init__(self, use_transformer: bool = True, model_name: Optional[str] = None):
        self.use_transformer = use_transformer
        self.model_name = model_name or "cardiffnlp/twitter-roberta-base-sentiment-latest"
        self._pipeline = None
        self._transformer_available = False

        if use_transformer:
            self._try_load_transformer()

    def _try_load_transformer(self) -> None:
        """Tente de charger le modèle transformer."""
        try:
            from transformers import pipeline as hf_pipeline

            logger.info(f"Loading sentiment model: {self.model_name}")
            self._pipeline = hf_pipeline(
                "sentiment-analysis",
                model=self.model_name,
                top_k=None,
                truncation=True,
                max_length=512,
            )
            self._transformer_available = True
            logger.info("Sentiment transformer loaded successfully")
        except ImportError:
            logger.warning(
                "transformers non disponible, fallback rule-based activé"
            )
            self._transformer_available = False
        except Exception as e:
            logger.warning(f"Impossible de charger le modèle transformer: {e}")
            self._transformer_available = False

    # ── Analyse unitaire ────────────────────────────────────────────────

    def analyze_text(self, text: str) -> Dict:
        """
        Analyse le sentiment d'un texte.

        Returns:
            {
                "label": "positive" | "negative" | "neutral",
                "score": float (0-1),
                "scores": {"positive": float, "negative": float, "neutral": float},
                "method": "transformer" | "rule_based"
            }
        """
        if not text or not text.strip():
            return {
                "label": "neutral",
                "score": 0.5,
                "scores": {"positive": 0.0, "negative": 0.0, "neutral": 1.0},
                "method": "empty",
            }

        if self._transformer_available and self._pipeline is not None:
            return self._analyze_transformer(text)
        return self._analyze_rule_based(text)

    def _analyze_transformer(self, text: str) -> Dict:
        """Analyse via le modèle HuggingFace."""
        try:
            results = self._pipeline(text[:512])

            if results and isinstance(results[0], list):
                results = results[0]

            scores = {}
            for item in results:
                label = item["label"].lower()
                if "pos" in label:
                    scores["positive"] = item["score"]
                elif "neg" in label:
                    scores["negative"] = item["score"]
                else:
                    scores["neutral"] = item["score"]

            best_label = max(scores, key=scores.get)

            return {
                "label": best_label,
                "score": scores[best_label],
                "scores": scores,
                "method": "transformer",
            }
        except Exception as e:
            logger.warning(f"Transformer error, fallback rule-based: {e}")
            return self._analyze_rule_based(text)

    def _analyze_rule_based(self, text: str) -> Dict:
        """Analyse par dictionnaire de mots-clés F1."""
        text_lower = text.lower()
        words = set(re.findall(r'\b\w+\b', text_lower))

        pos_count = len(words & POSITIVE_KEYWORDS)
        neg_count = len(words & NEGATIVE_KEYWORDS)
        neutral_mod = len(words & NEUTRAL_MODIFIERS)

        # Atténuer avec les modifiers
        if neutral_mod > 0:
            pos_count *= 0.7
            neg_count *= 0.7

        total = pos_count + neg_count
        if total == 0:
            return {
                "label": "neutral",
                "score": 0.5,
                "scores": {"positive": 0.0, "negative": 0.0, "neutral": 1.0},
                "method": "rule_based",
            }

        pos_ratio = pos_count / total
        neg_ratio = neg_count / total

        if pos_ratio > 0.6:
            label = "positive"
            score = min(0.5 + pos_ratio * 0.5, 1.0)
        elif neg_ratio > 0.6:
            label = "negative"
            score = min(0.5 + neg_ratio * 0.5, 1.0)
        else:
            label = "neutral"
            score = 0.5

        return {
            "label": label,
            "score": score,
            "scores": {
                "positive": round(pos_ratio, 4),
                "negative": round(neg_ratio, 4),
                "neutral": round(1.0 - pos_ratio - neg_ratio, 4) if pos_ratio + neg_ratio < 1 else 0.0,
            },
            "method": "rule_based",
        }

    # ── Analyse batch ───────────────────────────────────────────────────

    def analyze_batch(self, texts: List[str]) -> List[Dict]:
        """Analyse de sentiment pour une liste de textes."""
        if self._transformer_available and self._pipeline is not None:
            return self._analyze_batch_transformer(texts)
        return [self._analyze_rule_based(t) for t in texts]

    def _analyze_batch_transformer(self, texts: List[str]) -> List[Dict]:
        """Batch processing via transformer."""
        results = []
        try:
            truncated = [t[:512] for t in texts]
            raw_results = self._pipeline(truncated)

            for raw in raw_results:
                if isinstance(raw, list):
                    items = raw
                else:
                    items = [raw]

                scores = {}
                for item in items:
                    label = item["label"].lower()
                    if "pos" in label:
                        scores["positive"] = item["score"]
                    elif "neg" in label:
                        scores["negative"] = item["score"]
                    else:
                        scores["neutral"] = item["score"]

                best_label = max(scores, key=scores.get)
                results.append({
                    "label": best_label,
                    "score": scores[best_label],
                    "scores": scores,
                    "method": "transformer",
                })
        except Exception as e:
            logger.warning(f"Batch transformer error: {e}")
            results = [self._analyze_rule_based(t) for t in texts]

        return results

    # ── Analyse par pilote ──────────────────────────────────────────────

    def analyze_driver_sentiment(
        self, driver_name: str, texts: List[str]
    ) -> Dict:
        """
        Filtre les textes mentionnant un pilote et agrège le sentiment.

        Returns:
            {
                "driver": str,
                "total_mentions": int,
                "sentiment": {"positive": int, "negative": int, "neutral": int},
                "average_score": float,
                "overall_label": str,
                "details": [...]
            }
        """
        driver_lower = driver_name.lower()

        # Trouver les textes mentionnant le pilote
        relevant = []
        for text in texts:
            if driver_lower in text.lower():
                relevant.append(text)

        if not relevant:
            return {
                "driver": driver_name,
                "total_mentions": 0,
                "sentiment": {"positive": 0, "negative": 0, "neutral": 0},
                "average_score": 0.5,
                "overall_label": "neutral",
                "details": [],
            }

        analyses = self.analyze_batch(relevant)

        counts = {"positive": 0, "negative": 0, "neutral": 0}
        total_score = 0.0
        details = []

        for text, analysis in zip(relevant, analyses):
            label = analysis["label"]
            counts[label] += 1

            # Score signé : positif → +score, négatif → -score
            if label == "positive":
                total_score += analysis["score"]
            elif label == "negative":
                total_score -= analysis["score"]

            details.append({
                "text": text[:200],
                "label": label,
                "score": analysis["score"],
            })

        avg_score = total_score / len(relevant) if relevant else 0.0

        # Déterminer le label global
        if counts["positive"] > counts["negative"]:
            overall = "positive"
        elif counts["negative"] > counts["positive"]:
            overall = "negative"
        else:
            overall = "neutral"

        return {
            "driver": driver_name,
            "total_mentions": len(relevant),
            "sentiment": counts,
            "average_score": round(avg_score, 4),
            "overall_label": overall,
            "details": details,
        }

    # ── Résumé global ───────────────────────────────────────────────────

    def get_sentiment_summary(self, texts: List[str]) -> Dict:
        """
        Résumé global du sentiment d'un corpus.

        Returns:
            {
                "total": int,
                "distribution": {"positive": float, "negative": float, "neutral": float},
                "counts": {"positive": int, "negative": int, "neutral": int},
                "trend": "positive" | "negative" | "neutral" | "mixed",
                "confidence": float
            }
        """
        if not texts:
            return {
                "total": 0,
                "distribution": {"positive": 0.0, "negative": 0.0, "neutral": 0.0},
                "counts": {"positive": 0, "negative": 0, "neutral": 0},
                "trend": "neutral",
                "confidence": 0.0,
            }

        analyses = self.analyze_batch(texts)

        counts = {"positive": 0, "negative": 0, "neutral": 0}
        total_confidence = 0.0

        for a in analyses:
            counts[a["label"]] += 1
            total_confidence += a["score"]

        n = len(texts)
        distribution = {k: round(v / n, 4) for k, v in counts.items()}
        avg_confidence = total_confidence / n

        # Déterminer la tendance
        if distribution["positive"] > 0.5:
            trend = "positive"
        elif distribution["negative"] > 0.5:
            trend = "negative"
        elif distribution["positive"] > 0.3 and distribution["negative"] > 0.3:
            trend = "mixed"
        else:
            trend = "neutral"

        return {
            "total": n,
            "distribution": distribution,
            "counts": counts,
            "trend": trend,
            "confidence": round(avg_confidence, 4),
        }

    # ── Utilitaires ─────────────────────────────────────────────────────

    @staticmethod
    def extract_mentioned_drivers(text: str) -> List[str]:
        """Extrait les noms de pilotes mentionnés dans un texte."""
        text_lower = text.lower()
        mentioned = []
        for key, full_name in F1_DRIVERS.items():
            if key in text_lower:
                mentioned.append(full_name)
        return mentioned

    @staticmethod
    def extract_mentioned_teams(text: str) -> List[str]:
        """Extrait les écuries mentionnées dans un texte."""
        text_lower = text.lower()
        mentioned = []
        for team in F1_TEAMS:
            if team in text_lower:
                mentioned.append(team.title())
        return mentioned

    @property
    def is_transformer_available(self) -> bool:
        return self._transformer_available


def run() -> None:
    """CLI pour tester l'analyse de sentiment."""
    import argparse

    logging.basicConfig(level=logging.INFO)

    parser = argparse.ArgumentParser(description="F1 Sentiment Analyzer")
    parser.add_argument("--text", type=str, required=True, help="Texte à analyser")
    parser.add_argument(
        "--no-transformer",
        action="store_true",
        help="Forcer le mode rule-based",
    )
    args = parser.parse_args()

    analyzer = F1SentimentAnalyzer(use_transformer=not args.no_transformer)
    result = analyzer.analyze_text(args.text)

    print(f"\nTexte : {args.text}")
    print(f"Label : {result['label']}")
    print(f"Score : {result['score']:.4f}")
    print(f"Scores: {result['scores']}")
    print(f"Method: {result['method']}")

    drivers = F1SentimentAnalyzer.extract_mentioned_drivers(args.text)
    if drivers:
        print(f"Pilotes mentionnés: {', '.join(drivers)}")


if __name__ == "__main__":
    run()
