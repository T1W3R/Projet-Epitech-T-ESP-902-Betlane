# 📦 F1Bets Package

[![Python Version](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![Package](https://img.shields.io/badge/package-f1bets-orange.svg)](.)
[![Tests](https://img.shields.io/badge/tests-passing-green.svg)](../tests/)

Package Python pour prédictions et recommandations F1 - Partie cœur du système F1Mates AI.

## 📋 Table des matières

- [🚀 Démarrage rapide](#-démarrage-rapide)
- [📦 Installation](#-installation)
- [📊 Structure des données](#-structure-des-données)
- [🔧 Utilisation](#-utilisation)
- [🧪 Tests](#-tests)
- [⚙️ Configuration](#-configuration)

## 🚀 Démarrage rapide

```bash
# Installation rapide
pip install -e .[dev]

# Pipeline complet
python -m f1bets.data.ingest
python -m f1bets.data.features
python -m f1bets.modeling.train_baseline --target podium
uvicorn f1bets.api.main:app --reload
```

## 📦 Installation

### Prérequis

- **Python 3.11+**
- **macOS/Linux** recommandé

### Installation de base

```bash
# Créer environnement virtuel
python3 -m venv .venv
source .venv/bin/activate

# Installer package
pip install -e .[dev]
```

### Dépendances optionnelles

```bash
# Pour séries temporelles (PyTorch)
pip install -e '.[ts]'

# Pour XGBoost
pip install -e '.[xgboost]'

# Pour tracking MLflow
pip install -e '.[mlflow]'
```

## 📊 Structure des données

```
data/
├── raw/           # CSV sources bruts
│   ├── circuits.csv
│   ├── results.csv
│   ├── qualifying.csv
│   └── weather.csv
├── interim/       # Données nettoyées intermédiaires
│   ├── circuits.parquet
│   ├── results.parquet
│   └── merged_enriched.parquet
└── processed/     # Features finales
    └── train.parquet

models/
├── baselines/     # LR & RF calibrés
│   ├── podium/
│   └── top10/
└── timeseries/    # LSTM/Transformer
```

## 🔧 Utilisation

### Pipeline complet

```bash
# 1. Préparation des données
python -m f1bets.data.ingest
python -m f1bets.data.clean
python -m f1bets.data.enrich
python -m f1bets.data.features

# 2. Entraînement baselines
python -m f1bets.modeling.train_baseline --target podium
python -m f1bets.modeling.train_baseline --target top10

# 3. Séries temporelles (optionnel)
python -m f1bets.modeling.train_ts --target podium
python -m f1bets.modeling.train_ts --target top10

# 4. Lancement de l'API
uvicorn f1bets.api.main:app --reload
```

### Commandes par module

#### Pipeline de données

```bash
# Ingestion et fusion des sources
python -m f1bets.data.ingest

# Nettoyage et normalisation
python -m f1bets.data.clean

# Enrichissement (météo, circuits)
python -m f1bets.data.enrich

# Feature engineering
python -m f1bets.data.features
```

#### Modèles

```bash
# Entraînement baselines
python -m f1bets.modeling.train_baseline --target podium --model lr
python -m f1bets.modeling.train_baseline --target top10 --model rf

# Entraînement séries temporelles
python -m f1bets.modeling.train_ts --target podium
```

#### API

```bash
# Développement
uvicorn f1bets.api.main:app --reload

# Production
uvicorn f1bets.api.main:app --host 0.0.0.0 --port 8000
```

## 🧪 Tests

### Exécution complète

```bash
pytest -q
```

### Tests par module

```bash
# Tests des features
pytest tests/test_features.py -v

# Tests des modèles
pytest tests/test_models.py -v

# Tests de l'API
pytest tests/test_api.py -v

# Tests des recommandations
pytest tests/test_reco.py -v
```

### Couverture

```bash
pytest --cov=f1bets --cov-report=html
```

## ⚙️ Configuration

### Variables d'environnement

```bash
# Chemins de données (optionnel)
export F1_DATA_PATH=/custom/path/to/data
export F1_MODELS_PATH=/custom/path/to/models

# Configuration API
export F1_API_HOST=0.0.0.0
export F1_API_PORT=8000
```

### Configuration des modèles

Les paramètres sont configurés via `src/f1bets/config.py` :

```python
# Exemple de configuration
MODEL_CONFIG = {
    'baseline': {
        'lr': {'C': 1.0, 'max_iter': 1000},
        'rf': {'n_estimators': 100, 'max_depth': 10}
    },
    'timeseries': {
        'lstm_hidden': 64,
        'transformer_heads': 8
    }
}
```

---
