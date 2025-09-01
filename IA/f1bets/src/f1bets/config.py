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


def ensure_directories() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    BASELINES_DIR.mkdir(parents=True, exist_ok=True)
    TIMESERIES_DIR.mkdir(parents=True, exist_ok=True)
