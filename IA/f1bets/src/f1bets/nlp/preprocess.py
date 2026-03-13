import re
from typing import List, Dict, Set
import logging

logger = logging.getLogger(__name__)

# ── Pilotes pour extraction de mentions ─────────────────────────────────
DRIVER_ALIASES: Dict[str, List[str]] = {
    "Max Verstappen": ["verstappen", "max", "mad max"],
    "Lewis Hamilton": ["hamilton", "lewis", "ham"],
    "Charles Leclerc": ["leclerc", "charles"],
    "Lando Norris": ["norris", "lando"],
    "Carlos Sainz": ["sainz", "carlos"],
    "George Russell": ["russell", "george"],
    "Oscar Piastri": ["piastri", "oscar"],
    "Fernando Alonso": ["alonso", "fernando", "nando"],
    "Pierre Gasly": ["gasly", "pierre"],
    "Esteban Ocon": ["ocon", "esteban"],
    "Sergio Perez": ["perez", "checo"],
    "Yuki Tsunoda": ["tsunoda", "yuki"],
    "Liam Lawson": ["lawson", "liam"],
    "Oliver Bearman": ["bearman", "ollie"],
    "Kimi Antonelli": ["antonelli", "kimi"],
    "Isack Hadjar": ["hadjar", "isack"],
    "Gabriel Bortoleto": ["bortoleto", "gabriel"],
    "Alexander Albon": ["albon", "alex"],
    "Jack Doohan": ["doohan", "jack"],
    "Nico Hulkenberg": ["hulkenberg", "hulk", "nico"],
}


def clean_for_sentiment(text: str) -> str:
    """
    Nettoyage de texte spécialisé pour l'analyse de sentiments.
    Supprime URLs, mentions @, hashtags # mais conserve les emojis.
    """
    # Supprimer les URLs
    text = re.sub(r'https?://\S+', '', text)
    text = re.sub(r'www\.\S+', '', text)

    # Supprimer les mentions Twitter/Reddit
    text = re.sub(r'@\w+', '', text)
    text = re.sub(r'u/\w+', '', text)
    text = re.sub(r'r/\w+', '', text)

    # Supprimer les hashtags mais garder le texte
    text = re.sub(r'#(\w+)', r'\1', text)

    # Nettoyer les espaces multiples
    text = re.sub(r'\s+', ' ', text)

    return text.strip()


def extract_driver_mentions(text: str) -> List[str]:
    """
    Extrait les noms de pilotes F1 mentionnés dans un texte.

    Returns:
        Liste de noms complets de pilotes détectés
    """
    text_lower = text.lower()
    mentioned: Set[str] = set()

    for full_name, aliases in DRIVER_ALIASES.items():
        for alias in aliases:
            # Vérifier comme mot entier pour éviter les faux positifs
            pattern = r'\b' + re.escape(alias) + r'\b'
            if re.search(pattern, text_lower):
                mentioned.add(full_name)
                break

    return sorted(mentioned)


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
