from pathlib import Path
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import pandas as pd
from joblib import load

from f1bets.config import PROCESSED_DIR, BASELINES_DIR, RAW_DIR
from f1bets.reco.popular import compute_basic_scores
from f1bets.reco.hybrid import compute_hybrid_scores
from f1bets.data.features import build_future_features
from f1bets.data.drivers import list_drivers


class PredictRequest(BaseModel):
    season: int
    round: int


class DriverProba(BaseModel):
    driver_id: str
    proba_podium: float
    proba_top10: float


class PredictResponse(BaseModel):
    items: list[DriverProba]


class BasicSuggestRequest(BaseModel):
    friend_group_id: str
    season: int
    round: int
    top_n: int = 5


class SuggestItem(BaseModel):
    driver_id: str
    score: float
    proba_podium: float
    proba_top10: float


class SuggestResponse(BaseModel):
    items: list[SuggestItem]


class HybridSuggestRequest(BaseModel):
    user_id: str
    season: int
    round: int
    top_n: int = 5


class FutureEntry(BaseModel):
    driver_id: str
    constructor_id: str | None = None
    circuit_id: str | None = None
    grid: int | None = None
    qual_pos: int | None = None
    rain_bool: int | None = None


class FuturePredictRequest(BaseModel):
    season: int
    round: int
    entries: list[FutureEntry]


class FuturePredictResponse(BaseModel):
    items: list[DriverProba]


class DriversResponseItem(BaseModel):
    driver_id: str
    code: str | None = None
    name: str | None = None


class DriversResponse(BaseModel):
    items: list[DriversResponseItem]


app = FastAPI()


def _load_features_for_gp(df: pd.DataFrame, season: int, round_: int) -> pd.DataFrame:
    feats = [
        "grid",
        "qual_pos",
        "driver_form_3",
        "driver_form_5",
        "team_form_3",
        "team_form_5",
        "qual_delta",
        "circuit_perf_driver",
        "weather_risk",
    ]
    sub = df[(df["season"] == season) & (df["round"] == round_)].copy()
    if sub.empty:
        raise HTTPException(status_code=404, detail="GP introuvable")
    X = sub[feats].fillna(0)
    return sub.assign(_idx=sub.index), X


@app.on_event("startup")
def _startup() -> None:
    app.state.train_df = pd.read_parquet(PROCESSED_DIR / "train.parquet")
    app.state.model_podium = load(BASELINES_DIR / "podium" / "rf_cal.joblib")
    app.state.model_top10 = load(BASELINES_DIR / "top10" / "rf_cal.joblib")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/drivers", response_model=DriversResponse)
def drivers(source: str = "fastf1", season: int = 2024, round: int = 1, session: str = "R") -> DriversResponse:
    df = list_drivers(source, season, round, session)
    items = [DriversResponseItem(driver_id=row.driver_id, code=None if pd.isna(
        row.code) else row.code, name=None if pd.isna(row.name) else row.name) for row in df.itertuples(index=False)]
    return DriversResponse(items=items)


@app.get("/data/{table}")
def data_table(table: str, limit: int = 100, offset: int = 0) -> dict:
    if table == "train":
        return data_train(limit=limit, offset=offset)
    tables = {"races", "results", "qualifying",
              "circuits", "weather", "incidents"}
    if table not in tables:
        raise HTTPException(status_code=404, detail="table inconnue")
    path = RAW_DIR / f"{table}.csv"
    if not path.exists():
        raise HTTPException(status_code=404, detail="fichier introuvable")
    df = pd.read_csv(path)
    total = len(df)
    sub = df.iloc[offset: offset + limit]
    return {"total": int(total), "items": sub.to_dict(orient="records")}


@app.get("/data/train")
def data_train(limit: int = 100, offset: int = 0) -> dict:
    path = PROCESSED_DIR / "train.parquet"
    if not path.exists():
        raise HTTPException(status_code=404, detail="train introuvable")
    df = pd.read_parquet(path)
    total = len(df)
    sub = df.iloc[offset: offset + limit]
    return {"total": int(total), "items": sub.to_dict(orient="records")}


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]
    out = [
        DriverProba(
            driver_id=str(d),
            proba_podium=float(a),
            proba_top10=float(b),
        )
        for d, a, b in zip(sub["driver_id"].astype(str).values, p_podium, p_top10)
    ]
    return PredictResponse(items=out)


@app.post("/predict/future", response_model=FuturePredictResponse)
def predict_future(req: FuturePredictRequest) -> FuturePredictResponse:
    entries_df = pd.DataFrame([e.model_dump() for e in req.entries])
    sub, X = build_future_features(
        app.state.train_df, req.season, req.round, entries_df)
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]
    out = [
        DriverProba(
            driver_id=str(d),
            proba_podium=float(a),
            proba_top10=float(b),
        )
        for d, a, b in zip(sub["driver_id"].astype(str).values, p_podium, p_top10)
    ]
    return FuturePredictResponse(items=out)


@app.post("/suggest/basic", response_model=SuggestResponse)
def suggest_basic(req: BasicSuggestRequest) -> SuggestResponse:
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]
    df = compute_basic_scores(sub, p_podium, p_top10).sort_values(
        "score", ascending=False).head(req.top_n)
    items = [
        SuggestItem(
            driver_id=row.driver_id,
            score=float(row.score),
            proba_podium=float(row.proba_podium),
            proba_top10=float(row.proba_top10),
        )
        for row in df.itertuples(index=False)
    ]
    return SuggestResponse(items=items)


@app.post("/suggest/hybrid", response_model=SuggestResponse)
def suggest_hybrid(req: HybridSuggestRequest) -> SuggestResponse:
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]
    df = compute_hybrid_scores(sub, p_podium, p_top10, 0.6, 0.4).sort_values(
        "score", ascending=False).head(req.top_n)
    items = [
        SuggestItem(
            driver_id=row.driver_id,
            score=float(row.score),
            proba_podium=float(row.proba_podium),
            proba_top10=float(row.proba_top10),
        )
        for row in df.itertuples(index=False)
    ]
    return SuggestResponse(items=items)
