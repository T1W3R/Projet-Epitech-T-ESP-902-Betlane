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
        assert not narrative.startswith("Erreur")
    except ImportError:
        pytest.skip("Simple inference not available")


def test_simple_narrative_favoris_and_top():
    from f1bets.nlp.inference_simple import F1NarrativeGenerator

    gen = F1NarrativeGenerator()
    ctx_adv = (
        "Monaco - 2026. Favoris: Lando Norris (McLaren), Oscar Piastri (McLaren)"
    )
    out_adv = gen.generate_narrative(ctx_adv)
    assert "Lando Norris" in out_adv or "Lando" in out_adv
    assert "Oscar Piastri" in out_adv or "Piastri" in out_adv
    assert not out_adv.startswith("Erreur")

    ctx_top = "GP 2026 R5. Top: ['Yuki Tsunoda', 'Liam Lawson']."
    out_top = gen.generate_narrative(ctx_top)
    assert "Yuki Tsunoda" in out_top
    assert "Liam Lawson" in out_top


def test_simple_narrative_suggest_block():
    from f1bets.nlp.inference_simple import F1NarrativeGenerator

    gen = F1NarrativeGenerator()
    ctx = """
    Pilote: Oscar Piastri
    Contexte: GP saison 2026 manche 3.
    Statistiques ML: Probabilité de podium : 12.5%. Probabilité Top 10 : 88.0%.
    Sentiment public actuel: positive (score: 0.71/1.0).
    """
    out = gen.generate_narrative(ctx)
    assert "Oscar Piastri" in out or "Piastri" in out
    assert "12.5" in out or "podium" in out.lower()
    assert not out.startswith("Erreur")


def test_simple_analyze_race_uses_drivers():
    from f1bets.nlp.inference_simple import F1NarrativeGenerator

    gen = F1NarrativeGenerator()
    predictions = {
        "drivers": [
            {
                "name": "Alexander Albon",
                "driver_id": "23",
                "win_prob": 0.02,
                "podium_prob": 0.15,
                "top10_prob": 0.7,
                "dnf_prob": 0.05,
                "expected_position": 8.0,
                "recommendation_scores": {"basic": 0.1, "hybrid": 0.2, "advanced": 1.8},
            },
            {
                "name": "Max Verstappen",
                "driver_id": "1",
                "win_prob": 0.45,
                "podium_prob": 0.72,
                "top10_prob": 0.95,
                "dnf_prob": 0.02,
                "expected_position": 1.5,
                "recommendation_scores": {"basic": 0.5, "hybrid": 0.6, "advanced": 0.9},
            },
        ]
    }
    text = gen.analyze_race(2026, 4, predictions)
    assert "Verstappen" in text
    assert "Albon" in text
    assert "Grand Prix saison 2026" in text
