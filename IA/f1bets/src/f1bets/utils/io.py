from pathlib import Path
import pandas as pd
from f1bets.config import RAW_DIR, INTERIM_DIR, PROCESSED_DIR


def read_csv(path: Path) -> pd.DataFrame:
    return pd.read_csv(path)


def write_parquet(df: pd.DataFrame, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_parquet(path, index=False)


def read_parquet(path: Path) -> pd.DataFrame:
    return pd.read_parquet(path)


def write_csv(df: pd.DataFrame, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False)


def load_raw_table(name: str) -> pd.DataFrame:
    path = RAW_DIR / f"{name}.csv"
    return read_csv(path)


def save_interim(df: pd.DataFrame, name: str) -> Path:
    path = INTERIM_DIR / f"{name}.parquet"
    write_parquet(df, path)
    return path


def save_processed(df: pd.DataFrame, name: str) -> Path:
    path = PROCESSED_DIR / f"{name}.parquet"
    write_parquet(df, path)
    return path


def load_interim_table(name: str) -> pd.DataFrame:
    path = INTERIM_DIR / f"{name}.parquet"
    return read_parquet(path)
