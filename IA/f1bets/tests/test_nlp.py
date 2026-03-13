import pytest
try:
    from f1bets.nlp.inference_ollama import F1NarrativeGenerator
    # On teste réellement la connexion pour éviter les échecs en CI si le module est présent mais le service éteint
    generator = F1NarrativeGenerator()
    OLLAMA_AVAILABLE = generator._check_ollama_available()
except Exception:
    OLLAMA_AVAILABLE = False


@pytest.mark.skipif(not OLLAMA_AVAILABLE, reason="Ollama not available")
def test_ollama_connection():
    generator = F1NarrativeGenerator()
    assert generator._check_ollama_available()


@pytest.mark.skipif(not OLLAMA_AVAILABLE, reason="Ollama not available")
def test_narrative_generation():
    generator = F1NarrativeGenerator()
    context = "GP 2021 Round 1, Verstappen favori"

    narrative = generator.generate_narrative(context)

    assert isinstance(narrative, str)
    assert len(narrative) > 0
    assert not narrative.startswith("Erreur")


def test_simple_narrative_fallback():
    try:
        from f1bets.nlp.inference_simple import F1NarrativeGenerator
        generator = F1NarrativeGenerator()

        narrative = generator.generate_narrative("GP 2021 Round 1")

        assert isinstance(narrative, str)
        assert len(narrative) > 0
    except ImportError:
        pytest.skip("Simple inference not available")
