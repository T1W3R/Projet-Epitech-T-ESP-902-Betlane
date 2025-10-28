import re
from typing import List, Dict
import logging

logger = logging.getLogger(__name__)


def clean_text(text: str) -> str:
    text = re.sub(r'<[^>]+>', '', text)
    text = re.sub(r'\s+', ' ', text)
    text = text.strip()
    return text


def preprocess_texts(texts: List[Dict[str, str]]) -> List[Dict[str, str]]:
    processed = []

    for item in texts:
        text = item.get("text", "")
        cleaned = clean_text(text)

        if len(cleaned) > 100:
            processed.append({
                "source": item.get("source"),
                "year": item.get("year"),
                "text": cleaned
            })

    logger.info(f"Processed {len(processed)} texts (from {len(texts)})")

    return processed


def create_training_pairs(texts: List[Dict[str, str]]) -> List[Dict[str, str]]:
    pairs = []

    for item in texts:
        text = item.get("text", "")
        source = item.get("source", "")
        year = item.get("year", "")

        instruction = f"Analyze this F1 text from {source} ({year})"
        pairs.append({
            "instruction": instruction,
            "input": text[:2000],
            "output": text[:500]
        })

    return pairs
