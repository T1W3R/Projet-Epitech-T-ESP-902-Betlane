import logging
from pathlib import Path

import pandas as pd
from sqlalchemy import text
from f1bets.config import PROCESSED_DIR
from f1bets.database.connection import get_engine, init_db
from f1bets.utils.io import read_parquet

logger = logging.getLogger(__name__)


def load_sql_schema() -> str:
    schema_path = Path(__file__).parent / "schema.sql"
    with open(schema_path, "r") as f:
        return f.read()


def migrate_from_parquet() -> None:
    print("Schema already created, starting data migration...")

    try:
        df_train = read_parquet(PROCESSED_DIR / "train.parquet")
        print(f"Loaded {len(df_train)} rows from train.parquet")

        engine = get_engine()
        count = 0

        df_train_filtered = df_train[df_train["season"] >= 2018].copy()
        print(f"Filtering to seasons >= 2018: {len(df_train_filtered)} rows")

        with engine.connect() as conn:
            for idx, row in df_train_filtered.iterrows():
                season = int(row.get("season", 0))
                round_ = int(row.get("round", 0))
                driver_id = str(row.get("driver_id", ""))

                if not season or not round_ or not driver_id:
                    continue

                try:
                    conn.execute(text("""
                        INSERT INTO predictions (season, round, driver_id, predicted_position, 
                                                proba_podium, proba_top10, proba_dnf)
                        VALUES (:season, :round, :driver_id, :position, :podium, :top10, :dnf)
                        ON CONFLICT (season, round, driver_id) DO UPDATE
                        SET predicted_position = EXCLUDED.predicted_position,
                            proba_podium = EXCLUDED.proba_podium,
                            proba_top10 = EXCLUDED.proba_top10,
                            proba_dnf = EXCLUDED.proba_dnf
                    """), {
                        "season": season,
                        "round": round_,
                        "driver_id": driver_id,
                        "position": float(row.get("position", 0)),
                        "podium": float(row.get("target_podium", 0)),
                        "top10": float(row.get("target_top10", 0)),
                        "dnf": float(row.get("target_dnf", 0))
                    }, execution_options={"autocommit": False})
                    count += 1
                except Exception as e:
                    logger.debug("Ligne migration ignorée: %s", e)
                    continue

            conn.commit()
            print(f"Migration completed: {count} predictions inserted")

    except FileNotFoundError:
        print("No train.parquet found, skipping migration")


def run() -> None:
    print("Initializing database...")
    init_db()
    print("Database initialized")
    print("Starting migration from Parquet to PostgreSQL...")
    migrate_from_parquet()


if __name__ == "__main__":
    run()
