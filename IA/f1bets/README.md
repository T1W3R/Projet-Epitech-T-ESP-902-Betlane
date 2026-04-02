# F1Bets Package

Package Python pour prédictions et recommandations F1 - Système betlane AI refactorisé.

## Table des matières

- [Démarrage rapide](#démarrage-rapide)
- [Installation](#installation)
- [Structure](#structure)
- [Utilisation](#utilisation)
- [Production](#production)
- [Tests](#tests)

## Démarrage rapide

```bash
pip install -e ".[dev,all]"
./scripts/setup.sh
python -m f1bets.pipeline.orchestrator
python -m f1bets.modeling.train_lightgbm --target podium
uvicorn f1bets.api.main:app --reload
```

## Installation

### Prérequis

- Python 3.11+
- PostgreSQL 14+ (ou Docker)
- macOS/Linux recommandé

### Installation

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[all,dev]"

cp .env.example .env
docker-compose up -d

python -m f1bets.database.migrate
```

## Structure

```
f1bets/
├── src/f1bets/
│   ├── api/              # API FastAPI
│   ├── data/             # Pipeline ETL
│   ├── database/         # PostgreSQL & ORM
│   ├── modeling/         # Models ML (LGBM, XGBoost)
│   ├── nlp/              # LLM narratives
│   ├── pipeline/         # Orchestration
│   ├── reco/             # Recommandation hybride
│   └── utils/            # Utilitaires
├── models/
│   ├── advanced/         # LGBM/XGBoost
│   ├── baselines/        # Baselines (DNF)
│   ├── regression/       # Position
│   └── llm/              # Modèles NLP
├── data/
│   ├── raw/              # Sources brutes
│   ├── interim/          # Nettoyées
│   └── processed/        # Features
├── docs/                 # Documentation
└── tests/                # Tests unitaires
```

## Utilisation

### Pipeline ETL

```bash
python -m f1bets.pipeline.orchestrator
python -m f1bets.pipeline.orchestrator fetch
python -m f1bets.pipeline.orchestrator clean
python -m f1bets.pipeline.orchestrator enrich
python -m f1bets.pipeline.orchestrator features
```

### Saison courante (Jolpica + FastF1, sans Ergast)

Les données historiques Kaggle restent sur `python -m f1bets.data.fetch` (écrase tout `data/raw` : sauvegarder avant si besoin). Pour **une saison précise** (ex. 2026), l’API **Jolpica** (JSON sur `api.jolpi.ca`, chemin technique `/ergast/f1`) alimente calendrier, résultats, qualifs et classements ; **FastF1** complète la météo par GP terminé. Dépendances : `pip install -e ".[fetch]"`. Sorties : CSV sous `data/raw/` (dont `standings_drivers_<saison>.csv` optionnels), puis interim sous `data/interim/` et `data/processed/train.parquet` si vous enchaînez les étapes features.

```bash
pip install -e ".[fetch]"
python -m f1bets fetch --season 2026                    # raw uniquement
python -m f1bets fetch --season 2026 --through train   # régénère train.parquet
python -m f1bets fetch --season 2026 --no-fastf1       # sans météo FastF1
```

Après `--through train`, ré-entraîner les modèles (voir section suivante).

### Entraînement modèles

```bash
python -m f1bets.modeling.train_lightgbm --target podium
python -m f1bets.modeling.train_lightgbm --target top10
python -m f1bets.modeling.train_lightgbm --target dnf
```

### Backtest par GP

```bash
# Modèles joblib figés : rapide, mais le modèle a été entraîné sur tout l’historique (fuite temporelle).
python -m f1bets.modeling.backtest --out models/backtest/backtest_by_race.csv

# Anti-fuite : ré-entraînement podium + top10 sur le passé strict avant chaque GP (très lent ; --fast recommandé).
python -m f1bets.modeling.backtest --walk-forward --fast --season-min 2010 --season-max 2020
```

Le CSV inclut notamment `spearman_n`, `n_classes_podium` / `n_classes_top10` (log loss omis = une seule classe sur le GP après filtrage), et `mode` (`frozen_model` ou `walk_forward`).

### API

```bash
uvicorn f1bets.api.main:app --reload
```

Endpoints principaux:

- `POST /predict` - Prédictions historique (podium/top10)
- `POST /predict/auto` - Prédictions futur avec entries
- `POST /predict/complete` - Toutes les prédictions
- `POST /predict/narrative` - Analyse narrative AI (Ollama/Mistral)
- `POST /sentiment/analyze` - Analyse de sentiment d'un texte
- `POST /sentiment/batch` - Analyse batch de plusieurs textes
- `POST /sentiment/driver` - Sentiment agrégé pour un pilote
- `GET /sentiment/drivers` - Vue d'ensemble sentiment tous pilotes
- `POST /suggest/basic` - Suggestions populaires
- `POST /suggest/hybrid` - Suggestions hybrides
- `POST /suggest/advanced` - Suggestions avancées avec narrative AI
- `POST /pipeline/run` - Déclencher pipeline
- `GET /health` - Statut processus (léger)
- `GET /health/ready` - Prêt pour `/predict*` (train + modèles podium/top10) ; **503** sinon

### Exemple prédiction GP futur

```bash
curl -X POST http://127.0.0.1:8000/predict/auto \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "entries": [
      {"driver_id": "830", "grid": 1, "qual_pos": 1, "rain_bool": 0},
      {"driver_id": "1", "grid": 2, "qual_pos": 2, "rain_bool": 0}
    ]
  }'
```

### Exemple suggestions avancées

```bash
curl -X POST http://127.0.0.1:8000/suggest/advanced \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "season": 2025,
    "round": 21,
    "entries": [...],
    "top_n": 5
  }'
```

### Exemple commentaire intelligent (Stats + Sentiment)

```bash
curl -X POST http://127.0.0.1:8000/suggest/narrative \
  -H "Content-Type: application/json" \
  -d '{
    "driver_name": "Max Verstappen",
    "season": 2025,
    "round": 1,
    "proba_podium": 0.85,
    "proba_top10": 0.99
  }'
```

## Production

- **Guide déploiement** : [docs/deployment.md](docs/deployment.md) (chemins `ADVANCED_DIR`, Docker, variables d’environnement).
- **Vérifier les `.joblib`** avant release : `python scripts/verify_prod_models.py`
- **Régénérer `train.parquet`** : `./scripts/regenerate_processed_train.sh <saison>`
- **Backtest historique** : `./scripts/run_backtest.sh` (ou `python -m f1bets.modeling.backtest`)
- **Synthèse des métriques locales** (`models/**/*.csv`) : `PYTHONPATH=src python3 scripts/summarize_model_metrics.py`

### Tests

```bash
pytest -q
pytest tests/ -v
pytest --cov=f1bets --cov-report=html
```

## Fonctionnalités principales

### 🤖 Modèles ML

- **LightGBM** calibré pour podium/top10/DNF
- **Features avancées** : forme récente, performance circuit, météo
- **Support GP historiques** et **futurs** (avec entries)

### 🧠 NLP avec Ollama

- **Narrative AI** générée par Mistral
- **Noms de pilotes et écuries** dans les analyses
- **Style concis** (~200 caractères)
- **Context saison 2025**

### 📊 Recommandations

- **Basic** : Suggestions populaires
- **Hybrid** : Personnalisation utilisateur
- **Advanced** : IA + Narrative + Collaboratif

### 💬 Analyse de Sentiments

- **Transformer** : `cardiffnlp/twitter-roberta-base-sentiment-latest`
- **Fallback rule-based** : Dictionnaire F1 (FR/EN)
- **Collecte automatique** : Reddit r/formula1, Autosport, Motorsport.com
- **Analyse par pilote** : Agrégation du sentiment avec détails
- **Vue d'ensemble** : Sentiment global des 10 pilotes principaux

#### Exemples d'utilisation

```bash
# Analyse d'un texte
curl -X POST http://127.0.0.1:8000/sentiment/analyze \
  -H "Content-Type: application/json" \
  -d '{"text": "Verstappen wins with a brilliant victory!"}'

# Sentiment d'un pilote (collecte auto)
curl -X POST http://127.0.0.1:8000/sentiment/driver \
  -H "Content-Type: application/json" \
  -d '{"driver_name": "Verstappen", "reddit_limit": 10}'

# Vue d'ensemble
curl http://127.0.0.1:8000/sentiment/drivers

# CLI
python -m f1bets.nlp.sentiment --text "Amazing race by Leclerc!"
python -m f1bets.nlp.sentiment --text "Crash and DNF" --no-transformer
```

### 🗄️ PostgreSQL

- **Stockage persistant** des prédictions
- **Migrations** automatiques
- **Schéma complet** (drivers, races, predictions, etc.)

---

Voir [docs/backend_guide.md](docs/backend_guide.md) pour documentation complète de l'API.

Voir [docs/frontend_integration.md](docs/frontend_integration.md) pour exemples d'intégration frontend.
