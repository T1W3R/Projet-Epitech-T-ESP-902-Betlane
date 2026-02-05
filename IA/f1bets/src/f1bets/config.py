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

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://f1bets:f1bets@127.0.0.1:5433/f1bets"
)


def ensure_directories() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    BASELINES_DIR.mkdir(parents=True, exist_ok=True)
    TIMESERIES_DIR.mkdir(parents=True, exist_ok=True)
    REGRESSION_DIR.mkdir(parents=True, exist_ok=True)
    ADVANCED_DIR.mkdir(parents=True, exist_ok=True)
