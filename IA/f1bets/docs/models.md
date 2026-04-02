# Modèles de prédiction F1

## Vue d'ensemble

Le système F1Bets implémente plusieurs types de modèles pour différentes tâches de prédiction :

- Classification binaire (podium, top10, DNF)
- Régression (position exacte)
- Modèles basiques (LogisticRegression, RandomForest)
- Modèles avancés (XGBoost, LightGBM)

## Modèles baselines

### LogisticRegression

**Fichier** : `train_baseline.py`

**Caractéristiques** :

- Modèle linéaire simple et interprétable
- Calibration isotonique pour probabilités fiables
- Class_weight="balanced" pour gérer l'imbalance
- Solver="saga" pour support L1/L2

**Hyperparamètres** :

- C: 1.0
- max_iter: 2000

**Usage** :

```bash
python -m f1bets.modeling.train_baseline --target podium --model lr
```

**Avantages** :

- Rapide à entraîner
- Très interprétable
- Bon point de comparaison

**Limitations** :

- Linéaire (pas de non-linéarités)
- Moins performant sur données complexes

### RandomForest

**Fichier** : `train_baseline.py`

**Caractéristiques** :

- Ensemble de 400 arbres de décision
- Profondeur illimitée
- Feature importance disponible
- Calibration isotonique

**Hyperparamètres** :

- n_estimators: 400
- max_depth: None
- class_weight: "balanced_subsample"
- random_state: 42

**Usage** :

```bash
python -m f1bets.modeling.train_baseline --target podium --model rf
```

**Avantages** :

- Capture des non-linéarités
- Robuste aux outliers
- Feature importance native

**Limitations** :

- Plus lent à entraîner
- Moins interprétable qu'un modèle linéaire

## Modèles avancés

### XGBoost

**Fichier** : `train_advanced.py`

**Caractéristiques** :

- Gradient Boosting optimisé
- Features supplémentaires supportées
- Calibration isotonique
- Hyperparameter tuning possible

**Hyperparamètres** :

- n_estimators: 400
- max_depth: 6
- learning_rate: 0.05
- eval_metric: "logloss"

**Installation** :

```bash
pip install -e '.[xgboost]'
```

**Usage** :

```bash
python -m f1bets.modeling.train_advanced --target podium --model xgboost
```

**Avantages** :

- Très bonnes performances
- Feature importance (gain)
- Régularisation L1/L2 intégrée

**Limitations** :

- Nécessite optimisation des hyperparamètres
- Plus complexe

### LightGBM

**Fichier** : `train_advanced.py`

**Caractéristiques** :

- Gradient Boosting rapide
- Entraînement efficace
- Support natif des catégorielles
- Calibration isotonique

**Hyperparamètres** :

- num_leaves: 31
- n_estimators: 400
- learning_rate: 0.05

**Installation** :

```bash
pip install -e '.[lgbm]'
```

**Usage** :

```bash
python -m f1bets.modeling.train_advanced --target podium --model lgbm
```

**Avantages** :

- Très rapide à entraîner
- Gestion mémoire optimale
- Feature importance

**Limitations** :

- Moins robuste aux overfitting que XGBoost

## Modèles de régression

### Position exacte

**Fichier** : `train_regression.py`

**Target** : Position finale (1-20)

**Modèles disponibles** :

- RandomForestRegressor
- XGBRegressor
- LGBMRegressor

**Métriques** :

- MAE (Mean Absolute Error)
- RMSE (Root Mean Squared Error)
- MAPE (Mean Absolute Percentage Error)
- R² (coefficient de détermination)

**Usage** :

```bash
python -m f1bets.modeling.train_regression --model rf
python -m f1bets.modeling.train_regression --model xgboost
python -m f1bets.modeling.train_regression --model lgbm
```

**Performances attendues** :

- MAE: 2.5-3.5 positions
- RMSE: 3.5-4.5 positions
- R²: 0.6-0.75

## Modèle DNF

### Prédiction d'abandon

**Fichier** : `train_dnf.py`

**Target** : `dnf_bool` (0 = fini, 1 = abandon)

**Modèle** : RandomForestClassifier calibré

**Features spécifiques** :

- constructor_dnf_rate
- circuit_dnf_rate
- driver_dnf_history

**Usage** :

```bash
python -m f1bets.modeling.train_dnf
```

**Performances** :

- ROC AUC: ~0.70-0.75
- PR AUC: ~0.15-0.20 (classe minoritaire)

**Challenge** : Event rare (~10% des cas)

## Calibration des probabilités

Tous les modèles de classification utilisent `CalibratedClassifierCV` :

**Méthode** : Isotonic calibration

**Avantage** : Probabilités prédites = probabilités réelles

**Validation** : Courbes de calibration dans `models/*/calibration.png`

## Validation temporelle

Les modèles sont entraînés avec une **division temporelle** :

**Train** : Saisons < 2020 ou (2020 et round <= 21)
**Validation** : Saison 2020-2021
**Test** : Saison 2022+

**Raison** : Éviter le data leakage et tester en conditions réelles

## Métriques d'évaluation

### Classification

- **ROC AUC** : Capacité à discriminer les classes
- **PR AUC** : Performance sur classe minoritaire
- **Brier Score** : Erreur quadratique des probabilités
- **Log Loss** : Pénalité logaritmique

### Régression

- **MAE** : Erreur absolue moyenne (interprétable)
- **RMSE** : Erreur quadratique (pénalise les grosses erreurs)
- **MAPE** : Erreur relative en pourcentage
- **R²** : Variance expliquée (0-1)

## Feature importance

Les modèles arborescents fournissent des feature importances :

**RandomForest** : Importance basée sur Gini
**XGBoost** : Gain (amélioration de la fonction objectif)
**LightGBM** : Gain

**Visualisation** : SHAP disponible pour interprétabilité avancée

## Structure des fichiers modèles

```
models/
├── baselines/
│   ├── podium/
│   │   ├── logreg_cal.joblib
│   │   ├── rf_cal.joblib
│   │   └── *.png (courbes)
│   ├── top10/
│   └── dnf/
├── regression/
│   ├── rf/
│   │   ├── rf_regressor.joblib
│   │   └── residuals.png
│   ├── xgboost/
│   └── lgbm/
└── advanced/
    ├── podium/
    │   ├── xgboost_cal.joblib
    │   └── lgbm_cal.joblib
    └── top10/
```

## Chargement des modèles

```python
from joblib import load

model = load("models/baselines/podium/rf_cal.joblib")
proba = model.predict_proba(X)[:, 1]
```

## Recommandations d'utilisation

### Pour production

- Podium/Top10 : **RandomForest** (bon équilibre performance/simplicité)
- Position : **RandomForestRegressor** (stable)
- DNF : **RandomForest** (classe rare)

### Pour recherche

- Podium/Top10 : **XGBoost** (meilleures performances)
- Position : **XGBoost** ou **LightGBM** (précision maximale)

### Pour interprétabilité

- Utiliser SHAP sur RandomForest
- Analyser les courbes de calibration
- Visualiser les résidus (régression)

## Déploiement production (API)

En production, l’API ne charge **pas** les baselines `models/baselines/` pour `/predict` : elle privilégie **`models/advanced/<cible>/stacking/stack_cal.joblib`**, puis **`lgbm/lgbm_cal.joblib`** (voir `load_app_resources` dans `f1bets.api.dependencies`).

- **Artefacts** : placer les `.joblib` calibrés sous `models/advanced/` et vérifier avec `python scripts/verify_prod_models.py`.
- **Données** : `data/processed/train.parquet` doit accompagner le déploiement (ou volume monté).
- **Santé** : `GET /health/ready` expose l’état de chargement (503 si prédictions indisponibles).

Guide détaillé : [deployment.md](deployment.md).
