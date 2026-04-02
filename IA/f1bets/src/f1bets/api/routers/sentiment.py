from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, Request

from f1bets.api.dependencies import collect_all_sentiments
from f1bets.api.schemas import (
    DriverSentimentRequest,
    DriverSentimentResponse,
    DriversOverviewItem,
    DriversOverviewResponse,
    SentimentBatchRequest,
    SentimentBatchResponse,
    SentimentRequest,
    SentimentResponse,
    SentimentResult,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Sentiment Analysis"])


@router.post(
    "/sentiment/analyze",
    response_model=SentimentResponse,
    summary="Analyze sentiment of a single text",
)
def sentiment_analyze(req: SentimentRequest, request: Request) -> SentimentResponse:
    """Analyse le sentiment d'un texte libre."""
    if request.app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    result = request.app.state.sentiment_analyzer.analyze_text(req.text)
    drivers = request.app.state.sentiment_analyzer.extract_mentioned_drivers(
        req.text
    )
    teams = request.app.state.sentiment_analyzer.extract_mentioned_teams(req.text)

    return SentimentResponse(
        result=SentimentResult(**result),
        mentioned_drivers=drivers,
        mentioned_teams=teams,
    )


@router.post(
    "/sentiment/batch",
    response_model=SentimentBatchResponse,
    summary="Analyze sentiment of multiple texts",
)
def sentiment_batch(
    req: SentimentBatchRequest, request: Request
) -> SentimentBatchResponse:
    """Analyse de sentiment batch pour plusieurs textes."""
    if request.app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    results = request.app.state.sentiment_analyzer.analyze_batch(req.texts)
    summary = request.app.state.sentiment_analyzer.get_sentiment_summary(
        req.texts
    )

    return SentimentBatchResponse(
        results=[SentimentResult(**r) for r in results],
        summary=summary,
    )


@router.post(
    "/sentiment/driver",
    response_model=DriverSentimentResponse,
    summary="Get aggregated sentiment for a driver",
)
def sentiment_driver(
    req: DriverSentimentRequest, request: Request
) -> DriverSentimentResponse:
    """Sentiment agrégé pour un pilote avec collecte automatique."""
    if request.app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    texts: list[str] = []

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
            average_score=0.0,
            sentiment_score_normalized=0.0,
            overall_label="neutral",
            details=[],
        )

    result = request.app.state.sentiment_analyzer.analyze_driver_sentiment(
        req.driver_name, texts
    )

    return DriverSentimentResponse(**result)


@router.get(
    "/sentiment/drivers",
    response_model=DriversOverviewResponse,
    summary="Get overview of main drivers' sentiment",
)
def sentiment_drivers_overview(request: Request) -> DriversOverviewResponse:
    """Vue d'ensemble du sentiment pour les pilotes principaux."""
    if request.app.state.sentiment_analyzer is None:
        raise HTTPException(
            status_code=503, detail="Sentiment analyzer non disponible"
        )

    main_drivers = [
        "Verstappen",
        "Hamilton",
        "Leclerc",
        "Norris",
        "Sainz",
        "Russell",
        "Piastri",
        "Alonso",
        "Gasly",
        "Ocon",
    ]

    items: list[DriversOverviewItem] = []
    for driver in main_drivers:
        if collect_all_sentiments is not None:
            try:
                collected = collect_all_sentiments(
                    driver, reddit_limit=10, news_limit=5
                )
                texts = [item["text"] for item in collected]
                if texts:
                    result = (
                        request.app.state.sentiment_analyzer.analyze_driver_sentiment(
                            driver, texts
                        )
                    )
                    items.append(
                        DriversOverviewItem(
                            driver=driver,
                            overall_label=result["overall_label"],
                            average_score=result["average_score"],
                            total_mentions=result["total_mentions"],
                        )
                    )
                    continue
            except Exception as e:
                logger.debug("Overview sentiment %s: %s", driver, e)

        items.append(
            DriversOverviewItem(
                driver=driver,
                overall_label="neutral",
                average_score=0.5,
                total_mentions=0,
            )
        )

    return DriversOverviewResponse(drivers=items)
