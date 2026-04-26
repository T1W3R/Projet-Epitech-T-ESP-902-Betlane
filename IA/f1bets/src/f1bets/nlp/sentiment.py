"""
F1 Sentiment Analyzer — Analyse de sentiments pour textes F1.

Deux approches :
1. Transformer HuggingFace (cardiffnlp/twitter-roberta-base-sentiment-latest)
2. Fallback rule-based avec dictionnaire F1
"""

import logging
import re
from datetime import datetime, timezone
from typing import Optional

import numpy as np
import pandas as pd

from f1bets.constants import F1_DRIVERS, F1_TEAMS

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

    def analyze_text(self, text: str) -> dict:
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

    def _analyze_transformer(self, text: str) -> dict:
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

    def _analyze_rule_based(self, text: str) -> dict:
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

    def analyze_batch(self, texts: list[str]) -> list[dict]:
        """Analyse de sentiment pour une liste de textes."""
        if self._transformer_available and self._pipeline is not None:
            return self._analyze_batch_transformer(texts)
        return [self._analyze_rule_based(t) for t in texts]

    def _analyze_batch_transformer(self, texts: list[str]) -> list[dict]:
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
        self, driver_name: str, texts: list[str]
    ) -> dict:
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
                "average_score": 0.0,
                "sentiment_score_normalized": 0.0,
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
        nrel = len(relevant)
        vote_norm = (counts["positive"] - counts["negative"]) / max(nrel, 1)
        prob_shift = 0.0
        for analysis in analyses:
            s = analysis.get("scores", {})
            p = float(s.get("positive", 0.0))
            neg = float(s.get("negative", 0.0))
            neu = float(s.get("neutral", 0.0))
            denom = max(p + neg + neu, 1e-6)
            prob_shift += (p - neg) / denom
        prob_norm = prob_shift / max(nrel, 1)
        sentiment_normalized = float(
            np.clip(0.5 * vote_norm + 0.5 * prob_norm, -1.0, 1.0)
        )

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
            "sentiment_score_normalized": round(sentiment_normalized, 4),
            "overall_label": overall,
            "details": details,
        }

    def analyze_driver_sentiment_temporal(
        self,
        driver_name: str,
        items: list[tuple[datetime | str, str]],
        half_life_days: float = 3.0,
    ) -> dict:
        """
        Agrégation temporelle avec poids exponentiel (textes récents plus importants).
        items : (date, texte), date parseable par pandas.
        """
        if not items:
            return {
                "driver": driver_name,
                "total_mentions": 0,
                "weighted_sentiment": 0.0,
                "details": [],
            }
        now = datetime.now(timezone.utc)
        texts: list[str] = []
        weights: list[float] = []
        details: list[dict] = []
        driver_lower = driver_name.lower()
        for dt_raw, text in items:
            if driver_lower not in text.lower():
                continue
            if isinstance(dt_raw, str):
                ts = pd.to_datetime(dt_raw, utc=True, errors="coerce")
                if pd.isna(ts):
                    age_days = 7.0
                else:
                    age_days = max(
                        0.0, (now - ts.to_pydatetime()).total_seconds() / 86400.0
                    )
            else:
                d = dt_raw
                if d.tzinfo is None:
                    d = d.replace(tzinfo=timezone.utc)
                age_days = max(0.0, (now - d).total_seconds() / 86400.0)
            w = float(np.exp(-np.log(2) * age_days / max(half_life_days, 0.1)))
            analysis = self.analyze_text(text)
            s = analysis.get("scores", {})
            p = float(s.get("positive", 0.0))
            neg = float(s.get("negative", 0.0))
            neu = float(s.get("neutral", 0.0))
            denom = max(p + neg + neu, 1e-6)
            signed = (p - neg) / denom
            texts.append(text)
            weights.append(w)
            details.append(
                {
                    "text": text[:200],
                    "weight": round(w, 4),
                    "signed": round(signed, 4),
                }
            )
        if not weights:
            return {
                "driver": driver_name,
                "total_mentions": 0,
                "weighted_sentiment": 0.0,
                "details": [],
            }
        w_arr = np.array(weights, dtype=float)
        signed_arr = np.array([d["signed"] for d in details], dtype=float)
        weighted = float(np.sum(w_arr * signed_arr) / np.sum(w_arr))
        weighted = float(np.clip(weighted, -1.0, 1.0))
        return {
            "driver": driver_name,
            "total_mentions": len(texts),
            "weighted_sentiment": round(weighted, 4),
            "details": details,
        }

    def detect_momentum(
        self,
        driver_name: str,
        items: list[tuple[datetime | str, str]],
        short_days: float = 3.0,
        long_days: float = 7.0,
        threshold: float = 0.15,
    ) -> dict:
        """
        Compare le sentiment moyen des `short_days` derniers jours vs fenêtre `long_days`.
        """
        if not items:
            return {"momentum": None, "delta": 0.0, "short_mean": 0.0, "long_mean": 0.0}
        now = datetime.now(timezone.utc)
        driver_lower = driver_name.lower()
        short_vals: list[float] = []
        long_vals: list[float] = []
        for dt_raw, text in items:
            if driver_lower not in text.lower():
                continue
            if isinstance(dt_raw, str):
                ts = pd.to_datetime(dt_raw, utc=True, errors="coerce")
                if pd.isna(ts):
                    continue
                d = ts.to_pydatetime()
            else:
                d = dt_raw
                if d.tzinfo is None:
                    d = d.replace(tzinfo=timezone.utc)
            age = (now - d).total_seconds() / 86400.0
            if age > long_days:
                continue
            a = self.analyze_text(text)
            s = a.get("scores", {})
            p = float(s.get("positive", 0.0))
            neg = float(s.get("negative", 0.0))
            neu = float(s.get("neutral", 0.0))
            denom = max(p + neg + neu, 1e-6)
            signed = (p - neg) / denom
            if age <= short_days:
                short_vals.append(signed)
            long_vals.append(signed)
        short_mean = float(np.mean(short_vals)) if short_vals else 0.0
        long_mean = float(np.mean(long_vals)) if long_vals else 0.0
        delta = short_mean - long_mean
        momentum: str | None
        if delta > threshold:
            momentum = "positive"
        elif delta < -threshold:
            momentum = "negative"
        else:
            momentum = None
        return {
            "momentum": momentum,
            "delta": round(float(delta), 4),
            "short_mean": round(short_mean, 4),
            "long_mean": round(long_mean, 4),
        }

    # ── Résumé global ───────────────────────────────────────────────────

    def get_sentiment_summary(self, texts: list[str]) -> dict:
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
    def extract_mentioned_drivers(text: str) -> list[str]:
        """Extrait les noms de pilotes mentionnés dans un texte."""
        text_lower = text.lower()
        mentioned = []
        for key, full_name in F1_DRIVERS.items():
            if key in text_lower:
                mentioned.append(full_name)
        return mentioned

    @staticmethod
    def extract_mentioned_teams(text: str) -> list[str]:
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
