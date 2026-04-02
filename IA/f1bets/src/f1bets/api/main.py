from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from f1bets.api.dependencies import lifespan
from f1bets.api.routers import data, pipeline, predict, sentiment, suggest

app = FastAPI(lifespan=lifespan)

app.include_router(predict.router)
app.include_router(suggest.router)
app.include_router(sentiment.router)
app.include_router(data.router)
app.include_router(pipeline.router)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/health/ready")
def health_ready(request: Request) -> JSONResponse:
    """
    Sonde readiness : train.parquet + modèles podium et top10 requis pour /predict*.
    Réponse 503 si indisponible (ex. probe Kubernetes).
    """
    payload = getattr(request.app.state, "ml_readiness", None)
    if payload is None:
        return JSONResponse(
            status_code=503,
            content={"ready": False, "detail": "ml_readiness non initialisé"},
        )
    if not payload.get("ready_for_predict"):
        return JSONResponse(status_code=503, content=payload)
    return JSONResponse(status_code=200, content=payload)
