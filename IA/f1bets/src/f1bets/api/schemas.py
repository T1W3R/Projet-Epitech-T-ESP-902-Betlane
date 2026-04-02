from pydantic import BaseModel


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
    driver_code: str | None = None
    driver_name: str | None = None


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
    race_name: str | None = None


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
    win_prob: float = 0.0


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
    sentiment_score_normalized: float | None = None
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
    entries: list[FutureEntry] | None = None
    proba_podium: float | None = None
    proba_top10: float | None = None


class SuggestNarrativeResponse(BaseModel):
    driver_name: str
    commentary: str
    sentiment_score: float
    sentiment_label: str
    driver_id: str | None = None
    ml_proba_podium: float | None = None
    ml_proba_top10: float | None = None
    ml_predicted_rank: int | None = None
    feature_source: str | None = None
    ml_models_note: str | None = None


class RecommendationScores(BaseModel):
    basic: float
    hybrid: float
    advanced: float


class StrategyDriverRef(BaseModel):
    driver_id: str
    name: str
    score: float


class RaceStrategyInsight(BaseModel):
    top_favorites: list[StrategyDriverRef]
    outsiders: list[StrategyDriverRef]
    dnf_risk: list[StrategyDriverRef]
    value_hints: list[StrategyDriverRef]


class PredictionMeta(BaseModel):
    win_prob_method: str
    win_temperature: float | None = None
    distribution_temperature: float | None = None


class DriverFullPrediction(BaseModel):
    name: str
    driver_id: str
    win_prob: float
    podium_prob: float
    top10_prob: float
    dnf_prob: float
    expected_position: float
    position_distribution: dict[str, float]
    sentiment_score: float
    sentiment_momentum: str | None = None
    recommendation_scores: RecommendationScores
    explanations: dict[str, float] | None = None


class RaceFullPrediction(BaseModel):
    season: int
    round: int
    race_name: str | None = None
    drivers: list[DriverFullPrediction]
    narrative: str | None = None
    generated_at: str
    prediction_meta: PredictionMeta | None = None
    strategy: RaceStrategyInsight | None = None


class FullPredictRequest(BaseModel):
    season: int
    round: int
    entries: list[FutureEntry] | None = None
    race_name: str | None = None
    include_narrative: bool = False
    include_shap: bool = False
    include_strategy: bool = True
    normalize_win_probabilities: bool = True
