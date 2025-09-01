# 🚗 F1Mates AI

[![Python Version](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Tests](https://github.com/hugobaras/F1Mates-AI/actions/workflows/tests.yml/badge.svg)](https://github.com/hugobaras/F1Mates-AI/actions/workflows/tests.yml)
[![Code Style](https://img.shields.io/badge/code%20style-black-black.svg)](https://github.com/psf/black)

Système de prédiction et recommandations pour les paris sportifs F1 utilisant l'IA et les données historiques.

## 📋 Table des matières

- [✨ Fonctionnalités](#-fonctionnalités)
- [🏗️ Architecture](#️-architecture)
- [🚀 Installation](#-installation)
- [📖 Utilisation](#-utilisation)
- [🤖 Modèles](#-modèles)
- [🔧 Stack technique](#-stack-technique)
- [📊 Données](#-données)
- [🤝 Contribution](#-contribution)
- [📄 Licence](#-licence)

## ✨ Fonctionnalités

- **Prédictions de course** : Probabilités de podium et top 10 par pilote
- **Recommandations intelligentes** : Suggestions personnalisées basées sur l'historique et les préférences
- **API REST** : Endpoints pour prédictions et suggestions en temps réel
- **Modèles avancés** : Baselines calibrés + séries temporelles (LSTM/Transformer)
- **Évaluation rigoureuse** : Métriques ROC-AUC, PR-AUC, calibration curves

## 🏗️ Architecture

```
f1bets/
├── data/              # Données brutes, intermédiaires et traitées
│   ├── raw/          # CSV sources (résultats, qualifs, météo)
│   ├── interim/      # Données nettoyées
│   └── processed/    # Features finales
├── models/           # Modèles entraînés et métriques
│   ├── baselines/    # LogisticRegression & RandomForest
│   └── timeseries/   # LSTM/Transformer
├── src/f1bets/       # Code source
│   ├── data/         # Pipeline de données
│   ├── modeling/     # Entraînement et inférence
│   ├── reco/         # Système de recommandations
│   └── api/          # API FastAPI
└── tests/            # Tests unitaires
```

## 🚀 Installation

### Prérequis

- Python 3.11+
- macOS/Linux recommandé

### Installation rapide

```bash
# Cloner le repository
git clone https://github.com/hugobaras/F1Mates-AI.git
cd F1Mates-AI/f1bets

# Créer et activer l'environnement virtuel
python3 -m venv .venv
source .venv/bin/activate

# Installer le package
pip install -e .[dev]
```

### Dépendances optionnelles

```bash
# Pour les séries temporelles
pip install -e '.[ts]'

# Pour XGBoost
pip install -e '.[xgboost]'

# Pour le tracking MLflow
pip install -e '.[mlflow]'
```

## 📖 Utilisation

### Pipeline complet

```bash
# 1. Préparation des données
python -m f1bets.data.ingest
python -m f1bets.data.clean
python -m f1bets.data.enrich
python -m f1bets.data.features

# 2. Entraînement des baselines
python -m f1bets.modeling.train_baseline --target podium
python -m f1bets.modeling.train_baseline --target top10

# 3. Entraînement séries temporelles (optionnel)
python -m f1bets.modeling.train_ts --target podium
python -m f1bets.modeling.train_ts --target top10

# 4. Lancement de l'API
uvicorn f1bets.api.main:app --reload
```

### Tests

```bash
pytest -q
```

## 🤖 Modèles

### Baselines calibrés

- **LogisticRegression** et **RandomForest** pour podium/top10
- Calibration des probabilités avec `CalibratedClassifierCV`
- Métriques : ROC-AUC, PR-AUC, Brier Score, Log Loss

### Séries temporelles

- **LSTM** et **TransformerEncoder** pour capturer la dynamique
- Séquences par pilote avec features temporelles
- Early stopping sur PR-AUC de validation

### Recommandations

- **Populaire** : Suggestions basées sur l'historique du groupe
- **Hybride** : Personnalisation selon préférences utilisateur
- Score pondéré : probabilités IA + historique + nouveauté

## 🔧 Stack technique

**Langage :** Python 3.11
**Core :** pandas, numpy, scikit-learn, matplotlib, optuna
**ML avancé :** pytorch, pytorch-lightning (optionnel)
**Serving :** FastAPI, uvicorn
**Persistance :** Parquet + SQLite/PostgreSQL (optionnel)
**Tracking :** MLflow (optionnel)

## 📊 Données

### Sources

- **Résultats historiques** : positions, points, abandons
- **Qualifications** : temps Q1/Q2/Q3, positions
- **Circuits** : caractéristiques techniques (longueur, virages, altitude)
- **Météo** : températures air/piste, pluie
- **Incidents** : DNF, safety car

### Features

- Forme récente (3/5 dernières courses)
- Performance par circuit
- Delta qualifications
- Risque météorologique
- Historique pilote/constructeur

### Schémas

- `races`: season, round, date, circuit_id, circuit_name, country
- `results`: season, round, driver_id, constructor_id, grid, position, status, points
- `qualifying`: season, round, driver_id, q1, q2, q3, qual_pos
- `circuits`: circuit_id, name, length_km, turns, altitude_m
- `weather`: season, round, air_temp_c, track_temp_c, rain_bool
- `incidents`: season, round, driver_id, dnf_bool, sc_laps

## 🤝 Contribution

Nous accueillons les contributions ! Voici comment participer :

### Pour les développeurs

1. **Fork** le projet
2. **Clone** votre fork : `git clone https://github.com/votre-username/F1Mates-AI.git`
3. **Créez** une branche : `git checkout -b feature/amazing-feature`
4. **Commit** vos changements : `git commit -m 'feat: ajout fonctionnalité incroyable'`
5. **Push** vers la branche : `git push origin feature/amazing-feature`
6. **Ouvrez** une Pull Request

### Standards de code

- Utilisez **Black** pour le formatage
- Ajoutez des tests pour les nouvelles fonctionnalités
- Respectez les conventions de nommage
- Mettez à jour la documentation si nécessaire

### Signaler un bug

1. Vérifiez les [issues existantes](https://github.com/hugobaras/F1Mates-AI/issues)
2. Si votre problème n'est pas déjà signalé, [créez une nouvelle issue](https://github.com/hugobaras/F1Mates-AI/issues/new)
3. Fournissez autant de détails que possible

## 📄 Licence

Ce projet est sous licence MIT - voir le fichier [LICENSE](LICENSE) pour plus de détails.

---

## 📚 Documentation détaillée

### Pipeline de données

#### Phase 1 — Collecte & préparation

**Objectif :** Unifier résultats passés, qualifs, météo, circuits, abandons en tables propres.

**Prompts de génération :**

```
Crée src/f1bets/data/ingest.py pour charger CSV et fusionner par (season, round)
Crée src/f1bets/data/clean.py pour typer et normaliser les données
Crée src/f1bets/data/enrich.py pour joindre météo & circuits
Crée src/f1bets/data/features.py pour le feature engineering
```

#### Phase 2 — Modèles de base

**Tâches :**

- Classifier podium/top10 avec LR & RF
- Gérer le déséquilibre des classes
- Évaluer : ROC-AUC, PR-AUC, Brier, logloss

**Prompts :**

```
Crée src/f1bets/modeling/train_baseline.py pour entraîner LR & RF calibrés
Crée src/f1bets/modeling/evaluate.py pour métriques et courbes
Crée src/f1bets/modeling/infer.py pour prédictions batch/online
```

#### Phase 3 — Séries temporelles

**Idée :** Capturer la dynamique des pilotes via séquences LSTM/Transformer.

**Prompts :**

```
Crée src/f1bets/modeling/train_ts.py avec PyTorch Lightning
Mets à jour infer.py pour fusionner prédictions baseline + TS
```

#### Phase 4 — Recommandations IA

**Basique :** Suggestions populaires pondérées par probabilités.
**Avancé :** Personnalisation hybride selon préférences utilisateur.

**Prompts :**

```
Crée src/f1bets/reco/popular.py pour reco par groupe
Crée src/f1bets/reco/hybrid.py pour reco personnalisée
```

### API Endpoints

```python
POST /predict        # Probabilités podium/top10
POST /suggest/basic  # Suggestions populaires
POST /suggest/hybrid # Suggestions personnalisées
GET  /health         # Health check
```

### Variables d'environnement

Définir les chemins de données si nécessaire :

```bash
export F1_DATA_PATH=/path/to/data
export F1_MODELS_PATH=/path/to/models
```

---
