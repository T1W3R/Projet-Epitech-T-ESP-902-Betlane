# F1Bets

Package Python : données F1, features, modèles (LightGBM / stacking), API FastAPI (prédictions, recommandations, sentiment, narratives).

## Table des matières

- [Lancer l’IA](#lancer-lia) · [Installation](#installation) · [Structure du dépôt](#structure-du-dépôt)
- [Sources de données](#sources-de-données) · [Pipeline](#pipeline) · [Features](#features)
- [Modèles, chemins, déploiement](#modèles-chemins-déploiement) · [Base PostgreSQL (f1bets)](#base-postgresql-f1bets)
- [Utilisation](#utilisation) (ETL, saison, entraînement, API) · [Intégration client](#intégration-client) · [Production](#production)
- [Tests](#tests) · [Notebooks](#notebooks) · [Fonctionnalités](#fonctionnalités-principales)

Toutes les commandes ci-dessous partent du dossier **`IA/f1bets/`** (depuis la racine du monorepo : `cd IA/f1bets`).

## Lancer l’IA

### 1. Installation rapide (recommandé)

Avec un venv local et le Postgres fourni par ce dossier (port **5434** sur l’hôte, voir [`docker-compose.yml`](docker-compose.yml)) :

```bash
cd IA/f1bets
./scripts/setup.sh          # crée .venv, pip install -e ".[all,dev]", lance postgres, migrate
source .venv/bin/activate   # à refaire dans chaque nouveau terminal
```

Le script utilise `docker-compose` si présent ; sinon lancez le conteneur à la main : `docker compose up -d postgres` (même fichier).

### 2. Installation manuelle

```bash
cd IA/f1bets
python3 -m venv .venv
source .venv/bin/activate   # Windows : .venv\Scripts\activate
pip install -e ".[all,dev,fetch]"   # fetch = Jolpica / FastF1 / Kagglehub pour les commandes fetch
cp .env.example .env              # ajuster DATABASE_URL : 127.0.0.1:5434 si vous utilisez le compose du package
docker compose up -d postgres     # optionnel si vous avez déjà un Postgres (voir .env)
python -m f1bets.database.migrate
```

### 3. API FastAPI (développement)

Après `pip install -e "..."`, le module est importable partout :

```bash
cd IA/f1bets
source .venv/bin/activate
uvicorn f1bets.api.main:app --reload --host 127.0.0.1 --port 8000
```

- **URL** : [http://127.0.0.1:8000](http://127.0.0.1:8000) — doc interactive : `/docs`.
- Accès depuis un téléphone / autre machine sur le LAN : `--host 0.0.0.0 --port 8000` (et pare-feu ouvert).

Sans installation éditable, depuis `IA/f1bets` :

```bash
PYTHONPATH=src uvicorn f1bets.api.main:app --reload --host 127.0.0.1 --port 8000
```

### 4. API en conteneur (image du package)

```bash
cd IA/f1bets
docker build -t f1bets-api .
docker run --rm -p 8000:8000 f1bets-api
```

Le `Dockerfile` fixe `PYTHONPATH=/app/src`, `F1BETS_DATA_DIR` et `F1BETS_MODELS_DIR` ; montez des volumes si besoin (`-v $(pwd)/data:/app/data` etc.).

### 5. Données et modèles (ordre typique)

```bash
cd IA/f1bets && source .venv/bin/activate

# Pipeline complet (Kaggle / orchestrateur selon ta config)
python -m f1bets.pipeline.orchestrator

# Ou saison précise (Jolpica + option FastF1) puis train.parquet
python -m f1bets fetch --season 2026 --through train

python -m f1bets.modeling.train_lightgbm --target podium
python -m f1bets.modeling.train_lightgbm --target top10
# puis relancer uvicorn
```

### 6. Postgres : ce dépôt vs monorepo

| Contexte             | Fichier compose                | Port hôte → conteneur | Base / user typique   |
| -------------------- | ------------------------------ | --------------------- | --------------------- |
| **Package `f1bets`** | `IA/f1bets/docker-compose.yml` | **5434** → 5432       | `f1bets` / `f1bets`   |
| **Racine F1 Mates**  | `docker-compose.yml` (racine)  | **5433** → 5432       | `f1mates` / `f1mates` |

Tu peux brancher f1bets sur l’instance du monorepo en adaptant `.env` (`DATABASE_URL`, `POSTGRES_*`), mais les schémas / migrations peuvent différer : en général on utilise le Postgres du **même** projet que celui où tu exécutes `python -m f1bets.database.migrate`.

## Installation

**Prérequis** : Python 3.11+, PostgreSQL 14+ (ou Docker), macOS/Linux recommandé.

Les étapes détaillées sont dans [Lancer l’IA](#lancer-lia) ; équivalent condensé :

```bash
cd IA/f1bets
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[all,dev,fetch]"
cp .env.example .env
docker compose up -d postgres
python -m f1bets.database.migrate
```

## Structure du dépôt

```text
f1bets/
├── src/f1bets/
│   ├── api/          # API FastAPI
│   ├── data/         # Pipeline ETL, features (features.py)
│   ├── database/     # PostgreSQL & migrations
│   ├── modeling/     # LGBM, backtest, etc.
│   ├── nlp/          # LLM, sentiment
│   ├── pipeline/     # Orchestration
│   ├── reco/         # Recommandations
│   └── utils/
├── models/           # .joblib (advanced/, baselines/, …)
├── data/             # raw/ → interim/ → processed/ (train.parquet)
├── notebooks/        # Jupyter
├── scripts/          # verify_prod_models, backtest, etc.
└── tests/
```

## Sources de données

| Source                                           | Rôle                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| **Kaggle** (`melissamonfared/formula-1`)         | Historique 1950+ via `kagglehub` → CSV dans `data/raw/`                      |
| **Jolpica** (`api.jolpi.ca`, chemin type Ergast) | Saison ciblée : calendrier, résultats, qualifs, classements                  |
| **FastF1**                                       | Météo et compléments pour les GP déjà courus (souvent avec `fetch --season`) |

Dépendance fetch : `pip install -e ".[fetch]"`. L’écrasement de `data/raw` par un fetch Kaggle complet est possible : sauvegarder avant si besoin.

## Pipeline

Chaîne logique : **fetch → clean → enrich → features** → `data/processed/train.parquet` → entraînement → fichiers sous `models/advanced/…`.

Orchestrateur : `python -m f1bets.pipeline.orchestrator` (sous-commandes `fetch`, `clean`, `enrich`, `features`, etc.).

## Features

Calculées dans `src/f1bets/data/features.py` **sans** la position finale de la course en cours (éviter le fuite temporelle). Familles typiques :

| Thème          | Champs (exemples)                             | Idée                                        |
| -------------- | --------------------------------------------- | ------------------------------------------- |
| Départ         | `qual_pos`, `grid`, `qual_delta`              | Qualif, grille, pénalités                   |
| Forme pilote   | `driver_form_3`, `driver_form_5`              | Moyenne de points sur 3 / 5 courses passées |
| Forme équipe   | `team_form_3`, `team_form_5`                  | Points constructeur agrégés                 |
| Circuit        | `circuit_perf_driver`                         | Historique du pilote sur ce tracé           |
| Météo          | `weather_risk`                                | Pluie / risque (0/1)                        |
| Cibles (train) | `target_podium`, `target_top10`, `target_dnf` | Uniquement pour l’apprentissage             |

Pour un **GP futur**, les features sont recalculées à partir de l’historique strictement antérieur ; les requêtes `POST /predict/auto` (ou équivalent) attendent des **entries** (au minimum `driver_id`, `grid`, `qual_pos`, `rain_bool` par pilote) pour matérialiser la grille.

## Modèles, chemins, déploiement

| Variable d’environnement | Défaut             | Rôle                             |
| ------------------------ | ------------------ | -------------------------------- |
| `F1BETS_DATA_DIR`        | `<package>/data`   | `raw/`, `interim/`, `processed/` |
| `F1BETS_MODELS_DIR`      | `<package>/models` | Baselines, `advanced/`, etc.     |

Constantes utiles : `f1bets.config` (`PROCESSED_DIR`, `ADVANCED_DIR`).

**Fichiers chargés au démarrage** (ordre de priorité : stacking puis LGBM) : podium / top10 / DNF dans `models/advanced/{podium,top10,dnf}/stacking/stack_cal.joblib` ou `.../lgbm/lgbm_cal.joblib`. Données tabulaires : `data/processed/train.parquet`. Sans podium + top10 + `train.parquet`, les routes de prédiction principales peuvent répondre **503**.

Vérification avant release : `PYTHONPATH=src python3 scripts/verify_prod_models.py`. Image Docker : voir `Dockerfile` à la racine du package ; possibilité de monter des volumes et de surcharger `F1BETS_DATA_DIR` / `F1BETS_MODELS_DIR`.

Après de nouveaux résultats en saison : `python -m f1bets fetch --season <ANNÉE> --through train` (ou `./scripts/regenerate_processed_train.sh`), puis **ré-entraîner** les modèles avant de redéployer les `.joblib`.

Santé : `GET /health` (léger), `GET /health/ready` (train + modèles podium/top10 ; **503** si indisponible).

## Base PostgreSQL (f1bets)

Schéma géré par le package (pilotes, courses, prédictions, etc.). Migrations : `python -m f1bets.database.migrate`. Code : `src/f1bets/database/`.

## Utilisation

Les blocs suivants supposent `cd IA/f1bets` et `source .venv/bin/activate`.

### Pipeline ETL

```bash
python -m f1bets.pipeline.orchestrator
python -m f1bets.pipeline.orchestrator fetch
python -m f1bets.pipeline.orchestrator clean
python -m f1bets.pipeline.orchestrator enrich
python -m f1bets.pipeline.orchestrator features
```

### Saison courante (Jolpica + FastF1)

```bash
pip install -e ".[fetch]"
python -m f1bets fetch --season 2026
python -m f1bets fetch --season 2026 --through train
python -m f1bets fetch --season 2026 --no-fastf1
```

### Entraînement

```bash
python -m f1bets.modeling.train_lightgbm --target podium
python -m f1bets.modeling.train_lightgbm --target top10
python -m f1bets.modeling.train_lightgbm --target dnf
```

### Backtest

```bash
python -m f1bets.modeling.backtest --out models/backtest/backtest_by_race.csv
python -m f1bets.modeling.backtest --walk-forward --fast --season-min 2010 --season-max 2020
```

### API

Voir [Lancer l’IA § API FastAPI](#3-api-fastapi-développement). En raccourci :

```bash
cd IA/f1bets && source .venv/bin/activate
uvicorn f1bets.api.main:app --reload --host 127.0.0.1 --port 8000
```

**Base URL** : `http://127.0.0.1:8000`

Endpoints principaux : `POST /predict`, `POST /predict/auto`, `POST /predict/complete`, `POST /predict/narrative`, `POST /sentiment/*`, `POST /suggest/*`, `POST /pipeline/run`, `GET /health`, `GET /health/ready` (503 si modèles / train non prêts).

**Exemple prédiction GP futur**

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

**Exemple suggestions / narrative** : voir commandes `curl` dans la section « Fonctionnalités » (sentiment et suggestions) plus bas.

## Intégration client

Exemple minimal (navigateur ou React Native) :

```javascript
const API_BASE = "http://127.0.0.1:8000";

async function health() {
  const r = await fetch(`${API_BASE}/health`);
  return r.json();
}
```

Utiliser `127.0.0.1` plutôt que `localhost` si le DNS IPv6 pose problème. Même principe pour `POST /predict/auto` avec `Content-Type: application/json` et le corps montré ci-dessus.

## Production

Toujours depuis `IA/f1bets` (venv activé si besoin) :

- Vérifier les `.joblib` : `python scripts/verify_prod_models.py` (ou `PYTHONPATH=src python3 scripts/verify_prod_models.py`).
- Régénérer `train.parquet` : `./scripts/regenerate_processed_train.sh <saison>`.
- Backtest : `./scripts/run_backtest.sh` ou `python -m f1bets.modeling.backtest`.
- Métriques locales : `PYTHONPATH=src python3 scripts/summarize_model_metrics.py` (fichiers `models/**/*.csv`).

## Tests

Depuis `IA/f1bets` (venv + `pip install -e ".[dev]"`) :

```bash
cd IA/f1bets && source .venv/bin/activate
pytest -q
pytest tests/ -v
pytest --cov=f1bets --cov-report=html
```

## Notebooks

Dossier `notebooks/` : exploration, visu, modèles, pipeline. Depuis `IA/f1bets` :

```bash
cd IA/f1bets && source .venv/bin/activate
pip install -e ".[notebooks]"
# optionnel : python -m ipykernel install --user --name=f1bets --display-name "Python (f1bets)"
jupyter lab notebooks/
```

Fichiers typiques : `01_exploration_donnees.ipynb`, `02_visualisation.ipynb`, `03_modelisation.ipynb`, `04_analyse_resultats.ipynb`, `05_pipeline_complet.ipynb`. Exécuter le pipeline ETL au préalable si les notebooks chargent `data/processed/`.

## Fonctionnalités principales

### Modèles ML

- **LightGBM** (ou stacking) pour podium, top10, DNF
- **Features** : forme récente, circuit, météo (voir [Features](#features))
- **GP historiques et futurs** (entries pour le futur)

### NLP (Ollama / Mistral)

- Narratives courtes, noms pilotes/écuries, contexte saison

### Recommandations

- Basic / hybrid / advanced (suggestions de paris)

### Analyse de sentiment

- Modèle : `cardiffnlp/twitter-roberta-base-sentiment-latest`, fallback règles F1 FR/EN
- Collecte possible (Reddit, presse) selon configuration

**Exemples cURL**

```bash
curl -X POST http://127.0.0.1:8000/sentiment/analyze \
  -H "Content-Type: application/json" \
  -d '{"text": "Verstappen wins with a brilliant victory!"}'

curl -X POST http://127.0.0.1:8000/sentiment/driver \
  -H "Content-Type: application/json" \
  -d '{"driver_name": "Verstappen", "reddit_limit": 10}'

curl http://127.0.0.1:8000/sentiment/drivers

python -m f1bets.nlp.sentiment --text "Amazing race by Leclerc!"

curl -X POST http://127.0.0.1:8000/suggest/advanced \
  -H "Content-Type: application/json" \
  -d '{"user_id": "user_123", "season": 2025, "round": 21, "entries": [], "top_n": 5}'

curl -X POST http://127.0.0.1:8000/suggest/narrative \
  -H "Content-Type: application/json" \
  -d '{"driver_name": "Max Verstappen", "season": 2025, "round": 1, "proba_podium": 0.85, "proba_top10": 0.99}'
```

### PostgreSQL (f1bets)

Même instance possible que celle du monorepo ; le package applique son propre schéma/migrations côté utilisation f1bets (voir [Base PostgreSQL (f1bets)](#base-postgresql-f1bets)).
