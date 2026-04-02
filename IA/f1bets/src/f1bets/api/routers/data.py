from __future__ import annotations

import pandas as pd
from fastapi import APIRouter, HTTPException

from f1bets.api.schemas import DriversResponse, DriversResponseItem
from f1bets.config import RAW_DIR
from f1bets.database.connection import get_db
from f1bets.data.drivers import list_drivers

router = APIRouter(tags=["data"])


@router.get("/drivers", response_model=DriversResponse)
def drivers(
    source: str = "fastf1",
    season: int = 2024,
    round: int = 1,
    session: str = "R",
) -> DriversResponse:
    df = list_drivers(source, season, round, session)
    items = [
        DriversResponseItem(
            driver_id=row.driver_id,
            code=None if pd.isna(row.code) else row.code,
            name=None if pd.isna(row.name) else row.name,
        )
        for row in df.itertuples(index=False)
    ]
    return DriversResponse(items=items)


@router.get("/data/{table}")
def data_table(table: str, limit: int = 100, offset: int = 0) -> dict:
    if table == "train":
        return _data_train(limit=limit, offset=offset)
    tables = {"races", "results", "qualifying", "circuits", "weather", "incidents"}
    if table not in tables:
        raise HTTPException(status_code=404, detail="table inconnue")
    path = RAW_DIR / f"{table}.csv"
    if not path.exists():
        raise HTTPException(status_code=404, detail="fichier introuvable")
    df = pd.read_csv(path)
    total = len(df)
    sub = df.iloc[offset : offset + limit]
    return {"total": int(total), "items": sub.to_dict(orient="records")}


@router.get("/data/train")
def data_train(limit: int = 100, offset: int = 0) -> dict:
    return _data_train(limit=limit, offset=offset)


def _data_train(limit: int, offset: int) -> dict:
    with get_db() as db:
        from f1bets.database.models import Prediction

        total = db.query(Prediction).count()
        results = db.query(Prediction).offset(offset).limit(limit).all()
        items = [
            {
                "season": r.season,
                "round": r.round,
                "driver_id": r.driver_id,
                "predicted_position": r.predicted_position,
                "proba_podium": r.proba_podium,
                "proba_top10": r.proba_top10,
                "proba_dnf": r.proba_dnf,
            }
            for r in results
        ]
        return {"total": int(total), "items": items}
