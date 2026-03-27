from __future__ import annotations

from fastapi import FastAPI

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
