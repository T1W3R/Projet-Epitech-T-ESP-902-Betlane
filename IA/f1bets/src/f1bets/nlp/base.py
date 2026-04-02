"""
Interface commune pour la génération de narratifs F1 (Ollama, HF, fallback).
"""

from __future__ import annotations

import logging
import os
from typing import Any, Protocol, runtime_checkable

logger = logging.getLogger(__name__)


@runtime_checkable
class NarrativeGeneratorPort(Protocol):
    """Contrat minimal pour les backends de narration."""

    def generate_narrative(self, context: str, max_length: int = 512) -> str: ...

    def analyze_race(
        self, season: int, round_: int, predictions: dict[str, Any]
    ) -> str: ...


def get_narrative_generator(
    *,
    ollama_model: str | None = None,
    hf_model_path: str | None = None,
) -> NarrativeGeneratorPort | None:
    """
    Même cascade qu'avant : module Ollama si importable, sinon Transformers, sinon règles.
    """
    try:
        from f1bets.nlp.inference_ollama import F1NarrativeGenerator as OllamaGen

        model = ollama_model or os.getenv("F1BETS_OLLAMA_MODEL", "mistral")
        base = os.getenv("F1BETS_OLLAMA_URL", "http://localhost:11434")
        return OllamaGen(model_name=model, base_url=base)
    except ImportError:
        logger.debug("Module inference_ollama non disponible")
    except Exception as e:
        logger.warning("Échec init narratif Ollama: %s", e)

    try:
        from f1bets.nlp.inference import F1NarrativeGenerator as HfGen

        return HfGen(model_path=hf_model_path)
    except ImportError:
        logger.debug("Module inference (HF) non disponible")
    except Exception as e:
        logger.warning("Échec init narratif HF: %s", e)

    try:
        from f1bets.nlp.inference_simple import F1NarrativeGenerator

        return F1NarrativeGenerator()
    except ImportError:
        return None
