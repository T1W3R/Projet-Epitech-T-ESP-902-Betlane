from __future__ import annotations

from fastapi import APIRouter, HTTPException

from f1bets.api.schemas import PipelineRequest

try:
    from f1bets.pipeline.orchestrator import run_pipeline
except ImportError:
    run_pipeline = None  # type: ignore[misc, assignment]

router = APIRouter(tags=["pipeline"])


@router.post("/pipeline/run")
def run_pipeline_endpoint(req: PipelineRequest) -> dict:
    if run_pipeline is None:
        raise HTTPException(
            status_code=503, detail="Module pipeline non disponible"
        )
    try:
        run_pipeline(req.step)
        return {"status": "success", "step": req.step}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
