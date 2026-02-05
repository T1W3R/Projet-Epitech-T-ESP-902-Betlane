from pathlib import Path
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import pandas as pd
from joblib import load

from f1bets.config import RAW_DIR, ADVANCED_DIR
from f1bets.database.connection import get_db
from f1bets.reco.popular import compute_basic_scores
from f1bets.reco.hybrid import compute_hybrid_scores, compute_advanced_hybrid_scores
try:
    from f1bets.reco.clustering import get_user_cluster
except ImportError:
    get_user_cluster = None
try:
    from f1bets.reco.collaborative import get_top_recommendations
except ImportError:
    get_top_recommendations = None
from f1bets.data.features import build_future_features
from f1bets.data.drivers import list_drivers
try:
    from f1bets.nlp.inference_ollama import F1NarrativeGenerator
except ImportError:
    try:
        from f1bets.nlp.inference import F1NarrativeGenerator
    except ImportError:
        try:
            from f1bets.nlp.inference_simple import F1NarrativeGenerator
        except ImportError:
            F1NarrativeGenerator = None
try:
    from f1bets.pipeline.orchestrator import run_pipeline
except ImportError:
    run_pipeline = None


class PredictRequest(BaseModel):
    season: int
    round: int


class FutureEntry(BaseModel):
    driver_id: str
    constructor_id: str | None = None
    circuit_id: str | None = None
    grid: int | None = None
    qual_pos: int | None = None
    rain_bool: int | None = None


class DriverProba(BaseModel):
    driver_id: str
    proba_podium: float
    proba_top10: float


class PredictResponse(BaseModel):
    items: list[DriverProba]


class SuggestItem(BaseModel):
    driver_id: str
    score: float
    proba_podium: float
    proba_top10: float


class SuggestResponse(BaseModel):
    items: list[SuggestItem]
    narrative: str | None = None


class BasicSuggestRequest(BaseModel):
    friend_group_id: str
    season: int
    round: int
    top_n: int = 5
    entries: list[FutureEntry] | None = None


class HybridSuggestRequest(BaseModel):
    user_id: str
    season: int
    round: int
    top_n: int = 5
    entries: list[FutureEntry] | None = None


class AdvancedSuggestRequest(BaseModel):
    user_id: str
    season: int
    round: int
    top_n: int = 5
    entries: list[FutureEntry] | None = None


class FuturePredictRequest(BaseModel):
    season: int
    round: int
    entries: list[FutureEntry]


class FuturePredictResponse(BaseModel):
    items: list[DriverProba]


class AutoPredictRequest(BaseModel):
    season: int
    round: int
    circuit_id: str = "32"
    rain: bool = False
    entries: list[FutureEntry] | None = None


class DriversResponseItem(BaseModel):
    driver_id: str
    code: str | None = None
    name: str | None = None


class DriversResponse(BaseModel):
    items: list[DriversResponseItem]


class PositionPredictResponse(BaseModel):
    driver_id: str
    predicted_position: float


class DNFPredictResponse(BaseModel):
    driver_id: str
    proba_dnf: float


class CompletePredictResponse(BaseModel):
    driver_id: str
    predicted_position: float | None
    proba_podium: float
    proba_top10: float
    proba_dnf: float


class NarrativeRequest(BaseModel):
    season: int
    round: int
    context: str = ""


class NarrativeResponse(BaseModel):
    narrative: str


class PipelineRequest(BaseModel):
    step: str = "all"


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
    from f1bets.config import PROCESSED_DIR
    from f1bets.utils.io import read_parquet

    try:
        app.state.train_df = read_parquet(PROCESSED_DIR / "train.parquet")
        print(f"Loaded {len(app.state.train_df)} rows from train.parquet")
    except Exception as e:
        print("Warning: Could not load train.parquet")
        print(f"Error: {e}")
        app.state.train_df = None

    try:
        app.state.model_podium = load(
            ADVANCED_DIR / "podium" / "lgbm" / "lgbm_cal.joblib")
    except:
        app.state.model_podium = None

    try:
        app.state.model_top10 = load(
            ADVANCED_DIR / "top10" / "lgbm" / "lgbm_cal.joblib")
    except:
        app.state.model_top10 = None

    try:
        app.state.model_dnf = load(
            ADVANCED_DIR / "dnf" / "lgbm" / "lgbm_cal.joblib")
    except:
        app.state.model_dnf = None

    try:
        from f1bets.config import REGRESSION_DIR
        app.state.model_position = load(
            REGRESSION_DIR / "rf" / "rf_regressor.joblib")
    except:
        app.state.model_position = None

    try:
        app.state.narrative_generator = F1NarrativeGenerator(
            model_name="mistral")
    except Exception:
        app.state.narrative_generator = None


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
                "proba_dnf": r.proba_dnf
            }
            for r in results
        ]
        return {"total": int(total), "items": items}


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    if app.state.model_podium is None or app.state.model_top10 is None:
        raise HTTPException(status_code=503, detail="Modèles non disponibles")

    if app.state.train_df is None:
        raise HTTPException(
            status_code=503, detail="Données de train non chargées")

    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)

    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]

    out = [
        DriverProba(
            driver_id=str(d),
            proba_podium=float(p),
            proba_top10=float(t),
        )
        for d, p, t in zip(sub["driver_id"].values, p_podium, p_top10)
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
    if req.entries is not None and len(req.entries) > 0:
        sub, X = build_future_features(app.state.train_df, req.season, req.round, pd.DataFrame([
                                       e.model_dump() for e in req.entries]))
    else:
        try:
            sub, X = _load_features_for_gp(
                app.state.train_df, req.season, req.round)
        except HTTPException as e:
            if e.status_code == 404:
                raise HTTPException(
                    status_code=400,
                    detail=f"GP futur introuvable. Pour les GP futurs (season={req.season}, round={req.round}), vous devez fournir le paramètre 'entries' avec les données de qualification."
                )
            raise

    if app.state.model_podium is None or app.state.model_top10 is None:
        raise HTTPException(
            status_code=404, detail="Modèles ML non disponibles")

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
    if req.entries is not None and len(req.entries) > 0:
        sub, X = build_future_features(app.state.train_df, req.season, req.round, pd.DataFrame([
                                       e.model_dump() for e in req.entries]))
    else:
        try:
            sub, X = _load_features_for_gp(
                app.state.train_df, req.season, req.round)
        except HTTPException as e:
            if e.status_code == 404:
                raise HTTPException(
                    status_code=400,
                    detail=f"GP futur introuvable. Pour les GP futurs (season={req.season}, round={req.round}), vous devez fournir le paramètre 'entries' avec les données de qualification."
                )
            raise

    if app.state.model_podium is None or app.state.model_top10 is None:
        raise HTTPException(
            status_code=404, detail="Modèles ML non disponibles")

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


@app.post("/predict/position")
def predict_position(req: PredictRequest) -> dict:
    if app.state.model_position is None:
        raise HTTPException(
            status_code=404, detail="Modèle de position non disponible")
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    positions = app.state.model_position.predict(X)
    return {
        "items": [
            PositionPredictResponse(
                driver_id=str(d),
                predicted_position=float(p)
            )
            for d, p in zip(sub["driver_id"].astype(str).values, positions)
        ]
    }


@app.post("/predict/dnf")
def predict_dnf(req: PredictRequest) -> dict:
    if app.state.model_dnf is None:
        raise HTTPException(
            status_code=404, detail="Modèle DNF non disponible")
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    probas = app.state.model_dnf.predict_proba(X)[:, 1]
    return {
        "items": [
            DNFPredictResponse(
                driver_id=str(d),
                proba_dnf=float(p)
            )
            for d, p in zip(sub["driver_id"].astype(str).values, probas)
        ]
    }


@app.post("/predict/complete")
def predict_complete(req: PredictRequest) -> dict:
    sub, X = _load_features_for_gp(app.state.train_df, req.season, req.round)
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]

    p_dnf = None
    if app.state.model_dnf is not None:
        p_dnf = app.state.model_dnf.predict_proba(X)[:, 1]
    else:
        p_dnf = [0.0] * len(sub)

    pred_position = None
    if app.state.model_position is not None:
        pred_position = app.state.model_position.predict(X)

    return {
        "items": [
            CompletePredictResponse(
                driver_id=str(d),
                predicted_position=float(
                    p) if pred_position is not None else None,
                proba_podium=float(a),
                proba_top10=float(b),
                proba_dnf=float(c)
            )
            for d, a, b, c, p in zip(
                sub["driver_id"].astype(str).values,
                p_podium,
                p_top10,
                p_dnf,
                pred_position if pred_position is not None else [
                    None] * len(sub)
            )
        ]
    }


@app.post("/predict/auto", response_model=FuturePredictResponse)
def predict_auto(req: AutoPredictRequest) -> FuturePredictResponse:
    try:
        if req.entries is None or len(req.entries) == 0:
            raise HTTPException(
                status_code=400,
                detail="Les entries sont requises. Fournissez les positions de qualification manuellement."
            )

        entries_df = pd.DataFrame([e.model_dump() for e in req.entries])

        sub, X = build_future_features(
            app.state.train_df, req.season, req.round, entries_df)

        p_podium = app.state.model_podium.predict_proba(X)[:, 1]
        p_top10 = app.state.model_top10.predict_proba(X)[:, 1]

        out = [
            DriverProba(
                driver_id=str(d),
                proba_podium=float(p),
                proba_top10=float(t),
            )
            for d, p, t in zip(sub["driver_id"].astype(str).values, p_podium, p_top10)
        ]
        return FuturePredictResponse(items=out)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict/narrative", response_model=NarrativeResponse)
def predict_narrative(req: NarrativeRequest) -> NarrativeResponse:
    if app.state.narrative_generator is None:
        raise HTTPException(
            status_code=404, detail="Narrative generator not available")

    try:
        narrative = app.state.narrative_generator.generate_narrative(
            req.context)
        return NarrativeResponse(narrative=narrative)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/pipeline/run")
def run_pipeline_endpoint(req: PipelineRequest) -> dict:
    try:
        run_pipeline(req.step)
        return {"status": "success", "step": req.step}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/suggest/advanced", response_model=SuggestResponse)
def suggest_advanced(req: AdvancedSuggestRequest) -> SuggestResponse:
    if req.entries is not None and len(req.entries) > 0:
        sub, X = build_future_features(app.state.train_df, req.season, req.round, pd.DataFrame([
                                       e.model_dump() for e in req.entries]))
    else:
        try:
            sub, X = _load_features_for_gp(
                app.state.train_df, req.season, req.round)
        except HTTPException as e:
            if e.status_code == 404:
                raise HTTPException(
                    status_code=400,
                    detail=f"GP futur introuvable. Pour les GP futurs (season={req.season}, round={req.round}), vous devez fournir le paramètre 'entries' avec les données de qualification."
                )
            raise

    if app.state.model_podium is None or app.state.model_top10 is None:
        raise HTTPException(
            status_code=404, detail="Modèles ML non disponibles")
    p_podium = app.state.model_podium.predict_proba(X)[:, 1]
    p_top10 = app.state.model_top10.predict_proba(X)[:, 1]

    narrative_scores = None
    collaborative_scores = None
    cluster_preferences = {}
    narrative_text = None

    try:
        if app.state.narrative_generator is not None:
            top_driver_ids = sub["driver_id"].head(3).tolist()

            driver_mapping = {
                "1": "Lewis Hamilton (Mercedes)",
                "830": "Max Verstappen (Red Bull)",
                "844": "Charles Leclerc (Ferrari)",
                "847": "George Russell (Mercedes)",
                "832": "Carlos Sainz (Ferrari)",
                "840": "Lando Norris (McLaren)",
                "846": "Esteban Ocon (Alpine)",
                "842": "Pierre Gasly (Alpine)",
            }

            driver_info = []
            for driver_id in top_driver_ids:
                driver_id_str = str(driver_id)
                if driver_id_str in driver_mapping:
                    driver_info.append(driver_mapping[driver_id_str])
                else:
                    driver_rows = app.state.train_df[app.state.train_df["driver_id"].astype(
                        str) == driver_id_str]
                    if len(driver_rows) > 0:
                        driver_data = driver_rows.iloc[0]
                        driver_name = str(driver_data.get(
                            "name", f"Pilote {driver_id}"))
                        constructor = str(
                            driver_data.get("constructor_id", ""))
                        if constructor:
                            driver_info.append(
                                f"{driver_name} ({constructor})")
                        else:
                            driver_info.append(driver_name)
                    else:
                        driver_info.append(f"Pilote {driver_id}")

            favorites_text = ", ".join(driver_info)

            circuit_name = "Circuito de Interlagos"
            if req.entries and len(req.entries) > 0:
                if hasattr(req.entries[0], 'circuit_id') and req.entries[0].circuit_id:
                    circuit_mapping = {
                        "18": "Circuito de Interlagos (Brésil)",
                        "4": "Circuit de Silverstone (Royaume-Uni)",
                        "15": "Autodromo Nazionale di Monza (Italie)",
                        "12": "Circuit de Monaco",
                        "25": "Circuit des Amériques (USA)",
                    }
                    circuit_id = req.entries[0].circuit_id
                    circuit_name = circuit_mapping.get(
                        str(circuit_id), f"Circuit Round {req.round}")

            narrative_text = app.state.narrative_generator.generate_narrative(
                f"{circuit_name} - {req.season}. Favoris: {favorites_text}"
            )
            narrative_scores = pd.DataFrame({
                "driver_id": sub["driver_id"].values,
                "narrative_score": np.random.uniform(0, 1, len(sub))
            })
    except:
        pass

    df = compute_advanced_hybrid_scores(
        sub, p_podium, p_top10,
        narrative_scores=narrative_scores,
        collaborative_scores=collaborative_scores,
        cluster_preferences=cluster_preferences
    ).sort_values("score", ascending=False).head(req.top_n)

    items = [
        SuggestItem(
            driver_id=row.driver_id,
            score=float(row.score),
            proba_podium=float(row.proba_podium),
            proba_top10=float(row.proba_top10),
        )
        for row in df.itertuples(index=False)
    ]
    return SuggestResponse(items=items, narrative=narrative_text)
