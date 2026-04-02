from pathlib import Path
import os

PROJECT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.getenv("F1BETS_DATA_DIR", PROJECT_DIR / "data"))
RAW_DIR = DATA_DIR / "raw"
INTERIM_DIR = DATA_DIR / "interim"
PROCESSED_DIR = DATA_DIR / "processed"
MODELS_DIR = Path(os.getenv("F1BETS_MODELS_DIR", PROJECT_DIR / "models"))
BASELINES_DIR = MODELS_DIR / "baselines"
TIMESERIES_DIR = MODELS_DIR / "timeseries"
REGRESSION_DIR = MODELS_DIR / "regression"
ADVANCED_DIR = MODELS_DIR / "advanced"
RANKING_DIR = MODELS_DIR / "ranking"
SPRINT_MODELS_DIR = MODELS_DIR / "sprint"
SENTIMENT_DIR = MODELS_DIR / "sentiment"

# Sentiment analysis
SENTIMENT_MODEL_NAME = os.getenv(
    "SENTIMENT_MODEL_NAME",
    "cardiffnlp/twitter-roberta-base-sentiment-latest"
)
SENTIMENT_CACHE_DIR = Path(os.getenv(
    "SENTIMENT_CACHE_DIR",
    MODELS_DIR / "sentiment" / "cache"
))

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://f1bets:f1bets@127.0.0.1:5434/f1bets"
)


def ensure_directories() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    BASELINES_DIR.mkdir(parents=True, exist_ok=True)
    TIMESERIES_DIR.mkdir(parents=True, exist_ok=True)
    REGRESSION_DIR.mkdir(parents=True, exist_ok=True)
    ADVANCED_DIR.mkdir(parents=True, exist_ok=True)
    RANKING_DIR.mkdir(parents=True, exist_ok=True)
    SPRINT_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    (MODELS_DIR / "backtest").mkdir(parents=True, exist_ok=True)
    SENTIMENT_DIR.mkdir(parents=True, exist_ok=True)
    SENTIMENT_CACHE_DIR.mkdir(parents=True, exist_ok=True)
