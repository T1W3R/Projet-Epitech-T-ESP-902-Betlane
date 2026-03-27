import logging
import re
from typing import Set

from f1bets.constants import DRIVER_ALIASES

logger = logging.getLogger(__name__)


def clean_for_sentiment(text: str) -> str:
    """
    Nettoyage de texte spécialisé pour l'analyse de sentiments.
    Supprime URLs, mentions @, hashtags # mais conserve les emojis.
    """
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"www\.\S+", "", text)
    text = re.sub(r"@\w+", "", text)
    text = re.sub(r"u/\w+", "", text)
    text = re.sub(r"r/\w+", "", text)
    text = re.sub(r"#(\w+)", r"\1", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def extract_driver_mentions(text: str) -> list[str]:
    """
    Extrait les noms de pilotes F1 mentionnés dans un texte.

    Returns:
        Liste de noms complets de pilotes détectés
    """
    text_lower = text.lower()
    mentioned: Set[str] = set()

    for full_name, aliases in DRIVER_ALIASES.items():
        for alias in aliases:
            pattern = r"\b" + re.escape(alias) + r"\b"
            if re.search(pattern, text_lower):
                mentioned.add(full_name)
                break

    return sorted(mentioned)


def clean_text(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def preprocess_texts(texts: list[dict[str, str]]) -> list[dict[str, str]]:
    processed = []

    for item in texts:
        text = item.get("text", "")
        cleaned = clean_text(text)

        if len(cleaned) > 100:
            processed.append(
                {
                    "source": item.get("source"),
                    "year": item.get("year"),
                    "text": cleaned,
                }
            )

    logger.info(f"Processed {len(processed)} texts (from {len(texts)})")

    return processed


def create_training_pairs(texts: list[dict[str, str]]) -> list[dict[str, str]]:
    pairs = []

    for item in texts:
        text = item.get("text", "")
        source = item.get("source", "")
        year = item.get("year", "")

        instruction = f"Analyze this F1 text from {source} ({year})"
        pairs.append(
            {
                "instruction": instruction,
                "input": text[:2000],
                "output": text[:500],
            }
        )

    return pairs
