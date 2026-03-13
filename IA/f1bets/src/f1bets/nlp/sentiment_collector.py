"""
Collecte spécialisée de textes F1 pour l'analyse de sentiments.

Réutilise le pattern de collect_texts.py existant et ajoute
des fonctions ciblées par pilote.
"""

import logging
import requests
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)


def collect_reddit_sentiment(
    driver_name: str, subreddit: str = "formula1", limit: int = 25
) -> List[Dict[str, str]]:
    """
    Collecte les posts Reddit mentionnant un pilote F1.

    Args:
        driver_name: Nom du pilote (ex: "Verstappen")
        subreddit: Subreddit à scraper
        limit: Nombre max de posts

    Returns:
        Liste de dicts {"source", "text", "driver", "title", "score"}
    """
    texts = []
    url = (
        f"https://www.reddit.com/r/{subreddit}/search.json"
        f"?q={driver_name}&restrict_sr=1&sort=new&limit={limit}"
    )
    headers = {"User-Agent": "F1BetsBot/0.2.0"}

    try:
        response = requests.get(url, headers=headers, timeout=10)
        if response.status_code == 200:
            data = response.json()
            for post in data.get("data", {}).get("children", []):
                post_data = post.get("data", {})
                title = post_data.get("title", "")
                selftext = post_data.get("selftext", "")
                score = post_data.get("score", 0)

                combined = f"{title}. {selftext}".strip()
                if len(combined) > 10:
                    texts.append({
                        "source": "reddit",
                        "text": combined,
                        "driver": driver_name,
                        "title": title,
                        "score": score,
                    })
            logger.info(
                f"Collected {len(texts)} Reddit posts for {driver_name}"
            )
        else:
            logger.warning(f"Reddit API returned {response.status_code}")
    except requests.exceptions.Timeout:
        logger.error("Reddit request timed out")
    except Exception as e:
        logger.error(f"Failed to collect Reddit data for {driver_name}: {e}")

    return texts


def collect_news_headlines(
    driver_name: str, limit: int = 10
) -> List[Dict[str, str]]:
    """
    Collecte les headlines d'actualités F1 pour un pilote.

    Utilise l'API publique de Autosport / Motorsport.com
    en fallback scrape de titres.
    """
    texts = []
    urls = [
        f"https://www.autosport.com/f1/news/?q={driver_name}",
        f"https://www.motorsport.com/f1/news/?q={driver_name}",
    ]

    headers = {"User-Agent": "F1BetsBot/0.2.0"}

    for url in urls:
        try:
            response = requests.get(url, headers=headers, timeout=10)
            if response.status_code == 200:
                # Extraction basique de titres via regex
                import re

                titles = re.findall(
                    r'<h[1-4][^>]*>(.*?)</h[1-4]>', response.text, re.DOTALL
                )[:limit]

                for title in titles:
                    clean_title = re.sub(r'<[^>]+>', '', title).strip()
                    if len(clean_title) > 10 and driver_name.lower() in clean_title.lower():
                        texts.append({
                            "source": url.split("/")[2],
                            "text": clean_title,
                            "driver": driver_name,
                        })
                logger.info(
                    f"Collected {len(texts)} headlines from {url.split('/')[2]}"
                )
        except Exception as e:
            logger.error(f"Failed to collect from {url}: {e}")

    return texts


def collect_all_sentiments(
    driver_name: str,
    reddit_limit: int = 25,
    news_limit: int = 10,
) -> List[Dict[str, str]]:
    """
    Agrège toutes les sources de textes pour un pilote.

    Args:
        driver_name: Nom du pilote
        reddit_limit: Nombre max de posts Reddit
        news_limit: Nombre max de headlines par source

    Returns:
        Liste consolidée de tous les textes collectés
    """
    all_texts = []

    reddit = collect_reddit_sentiment(driver_name, limit=reddit_limit)
    all_texts.extend(reddit)

    news = collect_news_headlines(driver_name, limit=news_limit)
    all_texts.extend(news)

    logger.info(
        f"Total collected for {driver_name}: {len(all_texts)} texts "
        f"(Reddit: {len(reddit)}, News: {len(news)})"
    )

    return all_texts


def collect_multi_driver_sentiments(
    driver_names: List[str],
    reddit_limit: int = 15,
    news_limit: int = 5,
) -> Dict[str, List[Dict[str, str]]]:
    """
    Collecte les textes de sentiment pour plusieurs pilotes.

    Returns:
        Dict {driver_name: [texts]}
    """
    results = {}
    for name in driver_names:
        results[name] = collect_all_sentiments(
            name, reddit_limit=reddit_limit, news_limit=news_limit
        )
    return results


def run() -> None:
    """CLI pour tester la collecte de sentiments."""
    import argparse
    import json

    logging.basicConfig(level=logging.INFO)

    parser = argparse.ArgumentParser(description="F1 Sentiment Collector")
    parser.add_argument(
        "--driver", type=str, required=True, help="Nom du pilote"
    )
    parser.add_argument(
        "--limit", type=int, default=10, help="Nombre de posts"
    )
    parser.add_argument(
        "--output", type=str, default=None, help="Fichier de sortie JSON"
    )
    args = parser.parse_args()

    texts = collect_all_sentiments(args.driver, reddit_limit=args.limit)
    print(f"\nCollected {len(texts)} texts for {args.driver}")

    for i, t in enumerate(texts[:5]):
        print(f"\n[{i+1}] ({t['source']}) {t['text'][:150]}...")

    if args.output:
        with open(args.output, "w") as f:
            json.dump(texts, f, indent=2, ensure_ascii=False)
        print(f"\nSaved to {args.output}")


if __name__ == "__main__":
    run()
