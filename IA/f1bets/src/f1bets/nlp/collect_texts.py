import requests
from pathlib import Path
from typing import List, Dict
import time
import logging

logger = logging.getLogger(__name__)


def scrape_fia_communications(year: int) -> List[str]:
    texts = []

    base_url = "https://www.fia.com/documents/championships/fia-formula-one-world-championship-{}/season-season-championship"
    url = base_url.format(year)

    try:
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            texts.append(response.text[:5000])
            logger.info(f"Collected FIA data for {year}")
    except Exception as e:
        logger.error(f"Failed to collect FIA data: {e}")

    return texts


def scrape_reddit_f1(year: int, limit: int = 10) -> List[str]:
    texts = []

    url = f"https://www.reddit.com/r/formula1/top.json?t=year&limit={limit}"
    headers = {"User-Agent": "F1BetsBot/0.1.0"}

    try:
        response = requests.get(url, headers=headers, timeout=10)
        if response.status_code == 200:
            data = response.json()
            for post in data.get("data", {}).get("children", []):
                post_data = post.get("data", {})
                title = post_data.get("title", "")
                selftext = post_data.get("selftext", "")
                texts.append(f"{title}\n{selftext}")
            logger.info(f"Collected {len(texts)} Reddit posts")
    except Exception as e:
        logger.error(f"Failed to collect Reddit data: {e}")

    return texts


def scrape_autosport() -> List[str]:
    texts = []

    url = "https://www.autosport.com/f1/"

    try:
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            texts.append(response.text[:10000])
            logger.info("Collected Autosport data")
    except Exception as e:
        logger.error(f"Failed to collect Autosport data: {e}")

    return texts


def collect_texts(year: int) -> List[Dict[str, str]]:
    collected = []

    logger.info(f"Collecting texts for year {year}")

    fia_texts = scrape_fia_communications(year)
    for text in fia_texts:
        collected.append({"source": "FIA", "year": year, "text": text})

    reddit_texts = scrape_reddit_f1(year)
    for text in reddit_texts:
        collected.append({"source": "Reddit", "year": year, "text": text})

    autosport_texts = scrape_autosport()
    for text in autosport_texts:
        collected.append({"source": "Autosport", "year": year, "text": text})

    logger.info(f"Total texts collected: {len(collected)}")

    return collected


def save_texts(texts: List[Dict[str, str]], output_path: Path) -> None:
    import json

    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w") as f:
        json.dump(texts, f, indent=2)

    logger.info(f"Saved {len(texts)} texts to {output_path}")


def run() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--year", type=int, default=2024)
    parser.add_argument("--output", type=str, default="texts_collected.json")
    args = parser.parse_args()

    texts = collect_texts(args.year)
    save_texts(texts, Path(args.output))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run()
