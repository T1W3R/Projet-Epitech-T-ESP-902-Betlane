# Guide Complet - Backend F1Bets

## Table des Matières

1. [Architecture](#architecture)
2. [Pipeline de Données](#pipeline-de-données)
3. [API Endpoints](#api-endpoints)
4. [Exemples d'Utilisation](#exemples-dutilisation)
5. [Flow Complet](#flow-complet)

---

## Architecture

### Vue d'ensemble

Le backend F1Bets est organisé en **4 couches**:

```
┌─────────────────────────────────────────┐
│  API FastAPI (Endpoints REST)          │
├─────────────────────────────────────────┤
│  Modèles ML (LightGBM, XGBoost)        │
├─────────────────────────────────────────┤
│  Pipeline ETL (Ingestion → Features)   │
├─────────────────────────────────────────┤
│  PostgreSQL (Stockage persistant)      │
└─────────────────────────────────────────┘
```

### Composants Principaux

| Composant           | Description                                        | Localisation             |
| ------------------- | -------------------------------------------------- | ------------------------ |
| **API**             | Endpoints REST pour prédictions et recommandations | `src/f1bets/api/main.py` |
| **Pipeline ETL**    | Orchestration: fetch → clean → enrich → features   | `src/f1bets/pipeline/`   |
| **Modèles ML**      | LightGBM/XGBoost pour podium, top10, DNF           | `src/f1bets/modeling/`   |
| **Base de données** | PostgreSQL avec schéma complet                     | `src/f1bets/database/`   |
| **NLP**             | Génération narratives avec Ollama/Mistral          | `src/f1bets/nlp/`        |
| **Recommandation**  | Système de suggestions de paris                    | `src/f1bets/reco/`       |

---

## Pipeline de Données

### Étapes du Pipeline

Le pipeline ETL transforme les données brutes en features prêtes pour le ML:

```
Raw Data → Clean → Enrich → Features → Train → Models
```

### 1. Fetch (Ingestion)

**Script**: `python -m f1bets.data.fetch`

**Sources**:

- Kaggle Formula 1 Dataset (1950-2024)
- CSVs locaux: circuits, results, qualifying, races, weather

**Données récupérées**:

- Results: positions, points, DNFs
- Qualifying: positions Q1/Q2/Q3
- Races: dates, circuits, saisons
- Circuits: infos géographiques
- Weather: conditions météo

**Exemple**:

```bash
python -m f1bets.data.fetch
# Génère: data/raw/*.csv
```

### 2. Clean (Nettoyage)

**Script**: `python -m f1bets.data.clean`

**Actions**:

- Normalisation des noms de pilotes/écuries
- Conversion de types
- Gestion des valeurs manquantes
- Détection de DNFs depuis le status

**Sortie**: `data/interim/clean_*.parquet`

### 3. Enrich (Enrichissement)

**Script**: `python -m f1bets.data.enrich`

**Ajouts**:

- Merge results + qualifying + races
- Ajout des incidents (DNFs)
- Ajout des infos circuits
- Ajout des conditions météo

**Sortie**: `data/interim/merged_enriched.parquet`

### 4. Features (Ingénierie des Features)

**Script**: `python -m f1bets.modeling.features` OU `python -m f1bets.pipeline.orchestrator features`

**Features créées**:

| Feature               | Description                        | Type   |
| --------------------- | ---------------------------------- | ------ |
| `driver_form_3`       | Moyenne points 3 dernières courses | Float  |
| `driver_form_5`       | Moyenne points 5 dernières courses | Float  |
| `team_form_3`         | Forme écurie (3 courses)           | Float  |
| `team_form_5`         | Forme écurie (5 courses)           | Float  |
| `circuit_perf_driver` | Performance historique sur circuit | Float  |
| `qual_delta`          | Différence quali vs grille         | Int    |
| `weather_risk`        | Risque météo (pluie = risque)      | Int    |
| `target_podium`       | Classement podium (0/1)            | Binary |
| `target_top10`        | Classement top10 (0/1)             | Binary |
| `target_dnf`          | Abandon (0/1)                      | Binary |

**Sortie**: `data/processed/train.parquet`

### 5. Entraînement Modèles

**Scripts**:

- Podium: `python -m f1bets.modeling.train_lightgbm --target podium`
- Top10: `python -m f1bets.modeling.train_lightgbm --target top10`
- DNF: `python -m f1bets.modeling.train_lightgbm --target dnf`

**Modèles générés**: `models/advanced/{target}/lgbm/lgbm_cal.joblib`

---

## API Endpoints

### Base URL

```
http://127.0.0.1:8000
```

### 1. Health Check

**GET** `/health`

**Description**: Vérifie l'état de l'API

**Exemple**:

```bash
curl http://127.0.0.1:8000/health
```

**Réponse**:

```json
{
  "status": "ok",
  "models": ["podium", "top10", "dnf"]
}
```

---

### 2. Liste des Pilotes

**GET** `/drivers`

**Description**: Retourne la liste de tous les pilotes

**Exemple**:

```bash
curl http://127.0.0.1:8000/drivers
```

**Réponse**:

```json
{
  "drivers": [
    {"driver_id": "1", "driver_name": "Lewis Hamilton"},
    {"driver_id": "830", "driver_name": "Max Verstappen"},
    ...
  ]
}
```

---

### 3. Récupérer Données Brutes

**GET** `/data/{table}`

**Description**: Accède aux données de tables spécifiques

**Paramètres**:

- `table`: `results`, `qualifying`, `races`, `circuits`, `weather`
- `limit`: Nombre max de lignes (défaut: 100)
- `offset`: Pagination (défaut: 0)

**Exemple**:

```bash
curl "http://127.0.0.1:8000/data/results?limit=50&offset=0"
```

---

### 4. Récupérer Données d'Entraînement

**GET** `/data/train`

**Description**: Accède aux données processed (avec features)

**Paramètres**:

- `limit`: Nombre max de lignes
- `offset`: Pagination

**Exemple**:

```bash
curl "http://127.0.0.1:8000/data/train?limit=100"
```

**Usage**: Analyse des features, debugging, visualisation

---

### 5. Prédiction Historique (GP passé)

**POST** `/predict`

**Description**: Prédit pour un GP qui s'est déjà déroulé (données historiques)

**Body**:

```json
{
  "season": 2023,
  "round": 1
}
```

**Exemple**:

```bash
curl -X POST http://127.0.0.1:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"season": 2023, "round": 1}'
```

**Réponse**:

```json
{
  "items": [
    {
      "driver_id": "830",
      "proba_podium": 0.85,
      "proba_top10": 0.95
    },
    ...
  ]
}
```

**Usage**: Validation des modèles sur l'historique

---

### 6. Prédiction Future (Nouveau GP)

**POST** `/predict/future`

**Description**: Prédit pour un GP futur avec données de qualification

**Body**:

```json
{
  "season": 2025,
  "round": 21,
  "entries": [
    {
      "driver_id": "830",
      "circuit_id": "18",
      "grid": 1,
      "qual_pos": 1,
      "rain_bool": 0
    },
    ...
  ]
}
```

**Exemple**:

```bash
curl -X POST http://127.0.0.1:8000/predict/future \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "entries": [
      {"driver_id": "830", "circuit_id": "18", "grid": 1, "qual_pos": 1, "rain_bool": 0},
      {"driver_id": "1", "circuit_id": "18", "grid": 2, "qual_pos": 2, "rain_bool": 0}
    ]
  }'
```

**Usage**: Prédire le prochain GP avant la course

---

### 7. Prédiction Auto (Endroit Simplifié)

**POST** `/predict/auto`

**Description**: Version simplifiée de `/predict/future`

**Body**:

```json
{
  "season": 2025,
  "round": 21,
  "circuit_id": "18",
  "rain": false,
  "entries": [...]
}
```

**Exemple**: Idem `/predict/future`

**Usage**: API simplifiée pour frontend

---

### 8. Prédiction Position

**POST** `/predict/position`

**Description**: Prédit la position finale au classement

**Body**: Identique à `/predict/future`

**Réponse**:

```json
{
  "driver_id": "830",
  "predicted_position": 1.5,
  "confidence": 0.89
}
```

---

### 9. Prédiction DNF

**POST** `/predict/dnf`

**Description**: Prédit la probabilité d'abandon

**Body**: Identique à `/predict/future`

**Réponse**:

```json
{
  "driver_id": "830",
  "proba_dnf": 0.05
}
```

---

### 10. Prédiction Complète

**POST** `/predict/complete`

**Description**: Prédiction complète (podium + top10 + DNF + position)

**Body**: Identique à `/predict/future`

**Réponse**:

```json
{
  "driver_id": "830",
  "proba_podium": 0.85,
  "proba_top10": 0.95,
  "proba_dnf": 0.05,
  "predicted_position": 1.2
}
```

**Usage**: Vue complète pour un pilote

---

### 11. Analyse Narrative (NLP)

**POST** `/predict/narrative`

**Description**: Génère une analyse narrative d'un GP avec Ollama/Mistral

**Body**:

```json
{
  "season": 2025,
  "round": 21,
  "predictions": {
    "top3": ["830", "1", "844"],
    "surprise": "847"
  }
}
```

**Exemple**:

```bash
curl -X POST http://127.0.0.1:8000/predict/narrative \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "predictions": {"top3": ["830", "1"], "surprise": "844"}
  }'
```

**Réponse**:

```json
{
  "narrative": "Verstappen est favori grâce à sa constance..."
}
```

**Usage**: Génération de contenu d'analyse F1

---

### 12. Suggestions de Paris (Basic)

**POST** `/suggest/basic`

**Description**: Suggestions basées sur popularité et probabilités

**Body**:

```json
{
  "friend_group_id": "group_123",
  "season": 2025,
  "round": 21,
  "top_n": 5
}
```

**Réponse**:

```json
{
  "items": [
    {
      "driver_id": "830",
      "score": 0.92,
      "proba_podium": 0.85,
      "proba_top10": 0.95
    },
    ...
  ]
}
```

---

### 13. Suggestions Hybrides

**POST** `/suggest/hybrid`

**Description**: Suggestions avec clustering utilisateur

**Body**:

```json
{
  "user_id": "user_456",
  "season": 2025,
  "round": 21,
  "top_n": 5
}
```

**Usage**: Personnalisation selon groupe d'utilisateurs

---

### 14. Suggestions Avancées

**POST** `/suggest/advanced`

**Description**: Suggestions avec système avancé (narrative + collab)

**Body**: Identique à `/suggest/hybrid`

**Usage**: Recommandations les plus sophistiquées

---

### 15. Exécuter Pipeline ETL

**POST** `/pipeline/run`

**Description**: Lance le pipeline ETL complet

**Body**:

```json
{
  "step": "all"
}
```

**Options**:

- `"all"`: Toutes les étapes
- `"fetch"`: Seulement fetch
- `"clean"`: Seulement clean
- `"enrich"`: Seulement enrich
- `"features"`: Seulement features

**Exemple**:

```bash
curl -X POST http://127.0.0.1:8000/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"step": "features"}'
```

**Usage**: Rafraîchir les données avant un GP

---

## Exemples d'Utilisation

### Scénario 1: Prédire le GP de ce weekend

```bash
# 1. Après les qualifications, récupérer les positions
# 2. Appeler l'API
curl -X POST http://127.0.0.1:8000/predict/auto \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "entries": [
      {"driver_id": "830", "grid": 1, "qual_pos": 1, "rain_bool": 0},
      {"driver_id": "1", "grid": 2, "qual_pos": 2, "rain_bool": 0},
      {"driver_id": "844", "grid": 3, "qual_pos": 3, "rain_bool": 0}
    ]
  }'
```

### Scénario 2: Analyser un GP passé

```bash
curl -X POST http://127.0.0.1:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"season": 2023, "round": 1}'
```

### Scénario 3: Suggestions de paris pour utilisateur

```bash
curl -X POST http://127.0.0.1:8000/suggest/advanced \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "season": 2025,
    "round": 21,
    "top_n": 3
  }'
```

### Scénario 4: Générer une analyse

```bash
curl -X POST http://127.0.0.1:8000/predict/narrative \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "predictions": {
      "top3": ["830", "1", "844"],
      "surprise": "847"
    }
  }'
```

### Scénario 5: Rafraîchir les données

```bash
# Mise à jour complète
curl -X POST http://127.0.0.1:8000/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"step": "all"}'

# Mise à jour features seulement
curl -X POST http://127.0.0.1:8000/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"step": "features"}'
```

---

## Flow Complet

### Setup Initial

```bash
# 1. Installer les dépendances
pip install -e ".[all,dev]"

# 2. Démarrer PostgreSQL
docker-compose up -d postgres

# 3. Initialiser la base de données
python -m f1bets.database.migrate

# 4. Ingérer les données
python -m f1bets.data.fetch
python -m f1bets.data.clean
python -m f1bets.data.enrich
python -m f1bets.modeling.features

# 5. Entraîner les modèles
python -m f1bets.modeling.train_lightgbm --target podium
python -m f1bets.modeling.train_lightgbm --target top10

# 6. Démarrer l'API
uvicorn f1bets.api.main:app --reload
```

### Utilisation Hebdomadaire

```bash
# Vendredi soir (après quali)
curl -X POST http://127.0.0.1:8000/predict/auto \
  -H "Content-Type: application/json" \
  -d '{
    "season": 2025,
    "round": 21,
    "entries": [/* positions quali */]
  }'

# Dimanche matin (avant la course)
curl -X POST http://127.0.0.1:8000/suggest/advanced \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "season": 2025,
    "round": 21,
    "top_n": 5
  }'

# Après la course (raffraîchir)
curl -X POST http://127.0.0.1:8000/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"step": "features"}'
```

---

## Résumé des Endpoints

| Endpoint             | Type | Usage                 |
| -------------------- | ---- | --------------------- |
| `/health`            | GET  | Vérifier API          |
| `/drivers`           | GET  | Liste pilotes         |
| `/data/{table}`      | GET  | Données brutes        |
| `/data/train`        | GET  | Données features      |
| `/predict`           | POST | Prédiction historique |
| `/predict/future`    | POST | Prédiction future     |
| `/predict/auto`      | POST | Prédiction auto       |
| `/predict/position`  | POST | Position finale       |
| `/predict/dnf`       | POST | Probabilité abandon   |
| `/predict/complete`  | POST | Prédiction complète   |
| `/predict/narrative` | POST | Analyse narrative     |
| `/suggest/basic`     | POST | Suggestions basiques  |
| `/suggest/hybrid`    | POST | Suggestions hybrides  |
| `/suggest/advanced`  | POST | Suggestions avancées  |
| `/pipeline/run`      | POST | Exécuter pipeline     |

---

## Tips & Troubleshooting

### Problème: Modèles non trouvés

**Erreur**: `AttributeError: 'State' object has no attribute 'model_XXX'`

**Solution**:

```bash
# Réentraîner les modèles manquants
python -m f1bets.modeling.train_lightgbm --target podium
python -m f1bets.modeling.train_lightgbm --target top10
python -m f1bets.modeling.train_lightgbm --target dnf

# Relancer l'API pour charger les nouveaux modèles
```

**Note**: L'API retourne une erreur 404 pour les modèles non disponibles (ex: `/predict/position` sans modèle de régression).

### Problème: Données obsolètes

```bash
# Solution: Rafraîchir features
python -m f1bets.pipeline.orchestrator features
```

### Problème: Ollama non disponible

L'API utilise automatiquement un générateur simple en fallback.

### Optimisation: Fast Training

```bash
# Mode rapide (200 itérations au lieu de 500)
python -m f1bets.modeling.train_lightgbm --target podium --fast
```

---

**Guide complet - Version 1.0**  
**Documentation du Backend F1Bets**
