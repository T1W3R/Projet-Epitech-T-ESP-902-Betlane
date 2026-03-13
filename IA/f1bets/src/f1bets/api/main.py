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
try:
    from f1bets.nlp.sentiment import F1SentimentAnalyzer
    SENTIMENT_AVAILABLE = True
except ImportError:
    F1SentimentAnalyzer = None
    SENTIMENT_AVAILABLE = False
try:
    from f1bets.nlp.sentiment_collector import collect_all_sentiments
except ImportError:
    collect_all_sentiments = None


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


class SentimentRequest(BaseModel):
    text: str


class SentimentBatchRequest(BaseModel):
    texts: list[str]


class DriverSentimentRequest(BaseModel):
    driver_name: str
    collect_texts: bool = True
    texts: list[str] | None = None
    reddit_limit: int = 25


class SentimentResult(BaseModel):
    label: str
    score: float
    scores: dict
    method: str


class SentimentResponse(BaseModel):
    result: SentimentResult
    mentioned_drivers: list[str] = []
    mentioned_teams: list[str] = []


class SentimentBatchResponse(BaseModel):
    results: list[SentimentResult]
    summary: dict


class DriverSentimentResponse(BaseModel):
    driver: str
    total_mentions: int
    sentiment: dict
    average_score: float
    overall_label: str
    details: list[dict] = []


class DriversOverviewItem(BaseModel):
    driver: str
    overall_label: str
    average_score: float
    total_mentions: int


class DriversOverviewResponse(BaseModel):
    drivers: list[DriversOverviewItem]


class SuggestNarrativeRequest(BaseModel):
    driver_name: str
    season: int
    round: int
    proba_podium: float | None = None
    proba_top10: float | None = None


class SuggestNarrativeResponse(BaseModel):
    driver_name: str
    commentary: str
    sentiment_score: float
    sentiment_label: str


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

    # Sentiment analyzer
    try:
        if SENTIMENT_AVAILABLE and F1SentimentAnalyzer is not None:
            app.state.sentiment_analyzer = F1SentimentAnalyzer(use_transformer=True)
        else:
            app.state.sentiment_analyzer = None
    except Exception:
        app.state.sentiment_analyzer = None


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


@app.post("/suggest/narrative", response_model=SuggestNarrativeResponse, tags=["AI Narrative"], summary="Get an intelligent suggestion combining stats and sentiment")
def suggest_narrative(req: SuggestNarrativeRequest) -> SuggestNarrativeResponse:
    """Génère un conseil de pari intelligent basé sur les probabilités ML et le sentiment public actuel."""
    driver_name = req.driver_name
    
    # 1. Fetch sentiment
    sentiment_score = 0.5
    sentiment_label = "neutral"
    
    try:
        if app.state.sentiment_analyzer is not None:
            # Récupérer les textes (Reddit, etc.)
            texts = []
            if collect_all_sentiments is not None:
                collected = collect_all_sentiments(driver_name, reddit_limit=10)
                texts = [item["text"] for item in collected]
            
            if texts:
                sentiment_data = app.state.sentiment_analyzer.analyze_driver_sentiment(
                    driver_name, 
                    texts
                )
                sentiment_score = sentiment_data["average_score"]
                sentiment_label = sentiment_data["overall_label"]
    except Exception as e:
        print(f"Warning: Failed to fetch sentiment for narrative: {e}")

    # 2. Build context
    stats_ctx = ""
    if req.proba_podium is not None:
        stats_ctx += f"Probabilité de podium : {req.proba_podium*100:.1f}%. "
    if req.proba_top10 is not None:
        stats_ctx += f"Probabilité Top 10 : {req.proba_top10*100:.1f}%. "
        
    context = f"""
    Pilote: {driver_name}
    Contexte: GP saison {req.season} manche {req.round}.
    Statistiques ML: {stats_ctx if stats_ctx else "Non fournies."}
    Sentiment public actuel: {sentiment_label} (score: {sentiment_score:.2f}/1.0).
    """

    # 3. Generate narrative
    commentary = "Commentaire non disponible."
    if app.state.narrative_generator is not None:
        try:
            prompt = f"Génère un court conseil de pari de 2 phrases pour {driver_name}. Explique si c'est un bon pari ou s'il y a un risque en combinant les Stats ML et le Sentiment public : {context}"
            commentary = app.state.narrative_generator.generate_narrative(prompt)
        except Exception as e:
            print(f"Warning: Failed to generate narrative: {e}")
            commentary = f"Analyse non disponible (Erreur LLM). Stats: {stats_ctx} Sentiment: {sentiment_label}."
    else:
        commentary = f"Ollama non disponible. Modèle suggère: {stats_ctx} Le sentiment public est: {sentiment_label}."

    return SuggestNarrativeResponse(
        driver_name=driver_name,
        commentary=commentary,
        sentiment_score=sentiment_score,
        sentiment_label=sentiment_label
    )


# ── Sentiment Analysis Endpoints ────────────────────────────────────────

@app.post("/sentiment/analyze", response_model=SentimentResponse, tags=["Sentiment Analysis"], summary="Analyze sentiment of a single text")
def sentiment_analyze(req: SentimentRequest) -> SentimentResponse:
    """Analyse le sentiment d'un texte libre."""
    if app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    result = app.state.sentiment_analyzer.analyze_text(req.text)
    drivers = app.state.sentiment_analyzer.extract_mentioned_drivers(req.text)
    teams = app.state.sentiment_analyzer.extract_mentioned_teams(req.text)

    return SentimentResponse(
        result=SentimentResult(**result),
        mentioned_drivers=drivers,
        mentioned_teams=teams,
    )


@app.post("/sentiment/batch", response_model=SentimentBatchResponse, tags=["Sentiment Analysis"], summary="Analyze sentiment of multiple texts")
def sentiment_batch(req: SentimentBatchRequest) -> SentimentBatchResponse:
    """Analyse de sentiment batch pour plusieurs textes."""
    if app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    results = app.state.sentiment_analyzer.analyze_batch(req.texts)
    summary = app.state.sentiment_analyzer.get_sentiment_summary(req.texts)

    return SentimentBatchResponse(
        results=[SentimentResult(**r) for r in results],
        summary=summary,
    )


@app.post("/sentiment/driver", response_model=DriverSentimentResponse, tags=["Sentiment Analysis"], summary="Get aggregated sentiment for a driver")
def sentiment_driver(req: DriverSentimentRequest) -> DriverSentimentResponse:
    """Sentiment agrégé pour un pilote avec collecte automatique."""
    if app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    texts = []

    if req.texts:
        texts = req.texts
    elif req.collect_texts and collect_all_sentiments is not None:
        collected = collect_all_sentiments(
            req.driver_name, reddit_limit=req.reddit_limit
        )
        texts = [item["text"] for item in collected]

    if not texts:
        return DriverSentimentResponse(
            driver=req.driver_name,
            total_mentions=0,
            sentiment={"positive": 0, "negative": 0, "neutral": 0},
            average_score=0.5,
            overall_label="neutral",
            details=[],
        )

    result = app.state.sentiment_analyzer.analyze_driver_sentiment(
        req.driver_name, texts
    )

    return DriverSentimentResponse(**result)


@app.get("/sentiment/drivers", response_model=DriversOverviewResponse, tags=["Sentiment Analysis"], summary="Get overview of main drivers' sentiment")
def sentiment_drivers_overview() -> DriversOverviewResponse:
    """Vue d'ensemble du sentiment pour les pilotes principaux."""
    if app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    main_drivers = [
        "Verstappen", "Hamilton", "Leclerc", "Norris", "Sainz",
        "Russell", "Piastri", "Alonso", "Gasly", "Ocon",
    ]

    items = []
    for driver in main_drivers:
        if collect_all_sentiments is not None:
            try:
                collected = collect_all_sentiments(driver, reddit_limit=10, news_limit=5)
                texts = [item["text"] for item in collected]
                if texts:
                    result = app.state.sentiment_analyzer.analyze_driver_sentiment(
                        driver, texts
                    )
                    items.append(DriversOverviewItem(
                        driver=driver,
                        overall_label=result["overall_label"],
                        average_score=result["average_score"],
                        total_mentions=result["total_mentions"],
                    ))
                    continue
            except Exception:
                pass

        items.append(DriversOverviewItem(
            driver=driver,
            overall_label="neutral",
            average_score=0.5,
            total_mentions=0,
        ))

    return DriversOverviewResponse(drivers=items)
