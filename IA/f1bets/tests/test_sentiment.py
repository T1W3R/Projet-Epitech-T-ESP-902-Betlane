"""Tests pour le module d'analyse de sentiments F1."""

from f1bets.api.main import app
from fastapi.testclient import TestClient
import pytest
from f1bets.nlp.sentiment import F1SentimentAnalyzer
from f1bets.nlp.preprocess import clean_for_sentiment, extract_driver_mentions


# ── Tests F1SentimentAnalyzer (rule-based, toujours disponible) ─────────


class TestRuleBasedSentiment:
    @pytest.fixture
    def analyzer(self):
        return F1SentimentAnalyzer(use_transformer=False)

    def test_positive_text(self, analyzer):
        result = analyzer.analyze_text(
            "Verstappen wins the race with a brilliant victory!"
        )
        assert result["label"] == "positive"
        assert result["score"] > 0.5
        assert result["method"] == "rule_based"

    def test_negative_text(self, analyzer):
        result = analyzer.analyze_text(
            "Terrible crash and DNF for the driver, a real disaster"
        )
        assert result["label"] == "negative"
        assert result["score"] > 0.5
        assert result["method"] == "rule_based"

    def test_neutral_text(self, analyzer):
        result = analyzer.analyze_text(
            "The weather is cloudy today at the circuit"
        )
        assert result["label"] == "neutral"
        assert result["method"] == "rule_based"

    def test_empty_text(self, analyzer):
        result = analyzer.analyze_text("")
        assert result["label"] == "neutral"
        assert result["method"] == "empty"

    def test_scores_structure(self, analyzer):
        result = analyzer.analyze_text("Amazing podium finish")
        assert "positive" in result["scores"]
        assert "negative" in result["scores"]
        assert "neutral" in result["scores"]
        assert isinstance(result["score"], float)

    def test_french_positive(self, analyzer):
        result = analyzer.analyze_text(
            "Magnifique victoire, incroyable performance!"
        )
        assert result["label"] == "positive"

    def test_french_negative(self, analyzer):
        result = analyzer.analyze_text(
            "Abandon catastrophique, décevant et nul"
        )
        assert result["label"] == "negative"


class TestBatchAnalysis:
    @pytest.fixture
    def analyzer(self):
        return F1SentimentAnalyzer(use_transformer=False)

    def test_batch_analysis(self, analyzer):
        texts = [
            "Brilliant victory for Verstappen!",
            "Terrible crash at the start",
            "The race is scheduled for Sunday",
        ]
        results = analyzer.analyze_batch(texts)
        assert len(results) == 3
        assert results[0]["label"] == "positive"
        assert results[1]["label"] == "negative"

    def test_empty_batch(self, analyzer):
        results = analyzer.analyze_batch([])
        assert results == []


class TestDriverSentiment:
    @pytest.fixture
    def analyzer(self):
        return F1SentimentAnalyzer(use_transformer=False)

    def test_driver_sentiment(self, analyzer):
        texts = [
            "Verstappen wins again with an incredible performance!",
            "Verstappen crash at the first corner, disaster!",
            "Hamilton takes pole position brilliantly",
            "Verstappen podium finish, great result",
        ]
        result = analyzer.analyze_driver_sentiment("Verstappen", texts)
        assert result["driver"] == "Verstappen"
        assert result["total_mentions"] == 3
        assert result["sentiment"]["positive"] + \
            result["sentiment"]["negative"] + \
            result["sentiment"]["neutral"] == 3

    def test_no_mentions(self, analyzer):
        texts = ["Hamilton wins the race"]
        result = analyzer.analyze_driver_sentiment("Verstappen", texts)
        assert result["total_mentions"] == 0
        assert result["overall_label"] == "neutral"


class TestSentimentSummary:
    @pytest.fixture
    def analyzer(self):
        return F1SentimentAnalyzer(use_transformer=False)

    def test_summary(self, analyzer):
        texts = [
            "Amazing victory!",
            "Brilliant podium!",
            "Terrible crash and DNF",
        ]
        summary = analyzer.get_sentiment_summary(texts)
        assert summary["total"] == 3
        assert "positive" in summary["distribution"]
        assert "negative" in summary["distribution"]
        assert "neutral" in summary["distribution"]
        assert summary["trend"] in ["positive", "negative", "neutral", "mixed"]

    def test_empty_summary(self, analyzer):
        summary = analyzer.get_sentiment_summary([])
        assert summary["total"] == 0
        assert summary["trend"] == "neutral"


# ── Tests driver/team extraction ────────────────────────────────────────


class TestExtraction:
    def test_extract_drivers(self):
        text = "Verstappen and Hamilton had a great battle"
        drivers = F1SentimentAnalyzer.extract_mentioned_drivers(text)
        assert "Max Verstappen" in drivers
        assert "Lewis Hamilton" in drivers

    def test_extract_teams(self):
        text = "Mercedes and Ferrari are fighting for the championship"
        teams = F1SentimentAnalyzer.extract_mentioned_teams(text)
        assert "Mercedes" in teams
        assert "Ferrari" in teams

    def test_no_drivers(self):
        text = "The weather is nice today"
        drivers = F1SentimentAnalyzer.extract_mentioned_drivers(text)
        assert len(drivers) == 0


# ── Tests preprocess sentiment ──────────────────────────────────────────


class TestPreprocessSentiment:
    def test_clean_urls(self):
        text = "Check this https://example.com amazing race!"
        cleaned = clean_for_sentiment(text)
        assert "https://" not in cleaned
        assert "amazing race" in cleaned

    def test_clean_mentions(self):
        text = "@F1Fan said Hamilton is great u/redditor agrees"
        cleaned = clean_for_sentiment(text)
        assert "@F1Fan" not in cleaned
        assert "u/redditor" not in cleaned
        assert "Hamilton" in cleaned

    def test_clean_hashtags(self):
        text = "#F1 #Formula1 race is great"
        cleaned = clean_for_sentiment(text)
        assert "#" not in cleaned
        assert "F1" in cleaned

    def test_extract_driver_mentions(self):
        text = "Verstappen vs Leclerc duel was amazing"
        drivers = extract_driver_mentions(text)
        assert "Max Verstappen" in drivers
        assert "Charles Leclerc" in drivers

    def test_extract_no_false_positives(self):
        """Vérifier que les alias courts ne créent pas de faux positifs."""
        text = "The maximum speed was recorded"
        drivers = extract_driver_mentions(text)
        # "max" comme mot entier ne devrait pas matcher "maximum"
        assert "Max Verstappen" not in drivers


class TestTransformerAvailability:
    def test_fallback_when_no_transformer(self):
        analyzer = F1SentimentAnalyzer(use_transformer=False)
        assert not analyzer.is_transformer_available
        result = analyzer.analyze_text("Great victory!")
        assert result["method"] == "rule_based"


# ── Tests API Endpoints ───────────────────────────────────────────────


class MockSentimentAnalyzer:
    def analyze_driver_sentiment(self, driver_name, texts, **kwargs):
        return {
            "average_score": 0.8,
            "overall_label": "positive"
        }


class MockNarrativeGenerator:
    def generate_narrative(self, prompt, **kwargs):
        return "This is a mocked narrative output."


class TestSentimentAPI:
    def test_suggest_narrative_endpoint(self):
        with TestClient(app) as client:
            app.state.sentiment_analyzer = MockSentimentAnalyzer()
            app.state.narrative_generator = MockNarrativeGenerator()
            response = client.post(
                "/suggest/narrative",
                json={
                    "driver_name": "VER",
                    "season": 2023,
                    "round": 1,
                },
            )
        assert response.status_code == 200
        data = response.json()
        assert data["driver_name"] == "VER"
        assert data["commentary"] == "This is a mocked narrative output."
        assert isinstance(data["sentiment_score"], (int, float))
        assert data["sentiment_label"]
        assert data.get("driver_id") == "830"
        assert data.get("ml_proba_podium") is not None
        assert data.get("feature_source") == "parquet"
