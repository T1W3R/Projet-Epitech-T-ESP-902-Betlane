"""
Orchestration ETL : ``fetch`` → ``clean`` → ``enrich`` → ``features``.

- ``fetch`` : Kaggle par défaut (voir ``f1bets.data.fetch``).
- ``ingest`` (``f1bets.data.ingest``) n’est **pas** invoqué ici : ``enrich``
  reconstruit le merge depuis les tables ``clean_*`` si ``merged_events`` manque.
- Données raw → interim → ``data/processed/train.parquet`` via clean/enrich/features.
"""

import logging
from typing import Optional
from f1bets.data.fetch import run as fetch_run
from f1bets.data.clean import run as clean_run
from f1bets.data.enrich import run as enrich_run
from f1bets.data.features import run as features_run

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def run_pipeline(step: Optional[str] = None) -> None:
    logger.info("Starting F1Bets ETL pipeline")

    steps = {
        "fetch": lambda: fetch_run(),
        "clean": lambda: clean_run(),
        "enrich": lambda: enrich_run(),
        "features": lambda: features_run(),
        "all": lambda: run_all_steps()
    }

    if step:
        if step not in steps:
            raise ValueError(
                f"Unknown step: {step}. Available: {', '.join(steps.keys())}")
        logger.info(f"Running step: {step}")
        steps[step]()
    else:
        run_all_steps()

    logger.info("Pipeline completed successfully")


def run_all_steps() -> None:
    logger.info("Step 1/4: Fetching data from sources")
    try:
        fetch_run()
        logger.info("✓ Fetch completed")
    except Exception as e:
        logger.error(f"Fetch failed: {e}")
        raise

    logger.info("Step 2/4: Cleaning and normalizing data")
    try:
        clean_run()
        logger.info("✓ Clean completed")
    except Exception as e:
        logger.error(f"Clean failed: {e}")
        raise

    logger.info("Step 3/4: Enriching data")
    try:
        enrich_run()
        logger.info("✓ Enrich completed")
    except Exception as e:
        logger.error(f"Enrich failed: {e}")
        raise

    logger.info("Step 4/4: Creating features")
    try:
        features_run()
        logger.info("✓ Features completed")
    except Exception as e:
        logger.error(f"Features failed: {e}")
        raise


def run() -> None:
    import sys
    step = sys.argv[1] if len(sys.argv) > 1 else None
    run_pipeline(step)


if __name__ == "__main__":
    run()
