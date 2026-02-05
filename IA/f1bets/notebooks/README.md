# Notebooks Jupyter - F1Bets

Ce dossier contient des notebooks Jupyter pour l'exploration, la visualisation, la modélisation et l'analyse des données F1.

## Installation

Installez les dépendances nécessaires :

```bash
pip install -e ".[notebooks]"
```

Ou installez manuellement :

```bash
pip install jupyter ipykernel seaborn plotly
```

## Configuration du kernel

Pour utiliser le kernel Python du projet dans Jupyter :

```bash
python -m ipykernel install --user --name=f1bets --display-name "Python (f1bets)"
```

Puis sélectionnez le kernel "Python (f1bets)" dans Jupyter.

## Notebooks disponibles

### 01_exploration_donnees.ipynb

Exploration des données brutes et intermédiaires :
- Chargement des données CSV et Parquet
- Statistiques descriptives
- Détection de valeurs manquantes et anomalies
- Analyse par pilote, écurie et saison

### 02_visualisation.ipynb

Visualisations des données F1 :
- Distribution des positions et points
- Évolution temporelle des performances
- Performance par pilote et écurie
- Analyse des circuits et conditions météo
- Matrice de corrélation des features
- Visualisations interactives avec Plotly

### 03_modelisation.ipynb

Entraînement interactif des modèles ML :
- Préparation des features et targets
- Split train/validation/test
- Entraînement LightGBM et XGBoost
- Visualisation de l'importance des features
- Évaluation avec métriques (ROC, PR, calibration)
- Comparaison des modèles par target

### 04_analyse_resultats.ipynb

Analyse des performances des modèles :
- Chargement des métriques sauvegardées
- Matrice de confusion
- Analyse des erreurs de prédiction
- Distribution des probabilités
- Analyse par features et saison
- Visualisation prédictions vs réalité

### 05_pipeline_complet.ipynb

Exécution interactive du pipeline ETL :
- Étape 1 : Fetch (collecte des données)
- Étape 2 : Clean (nettoyage)
- Étape 3 : Enrich (enrichissement)
- Étape 4 : Features (ingénierie des features)
- Visualisation des transformations à chaque étape
- Résumé du pipeline

## Utilisation

1. Lancez Jupyter depuis le dossier `f1bets/` :

```bash
cd IA/f1bets
jupyter notebook notebooks/
```

Ou avec JupyterLab :

```bash
jupyter lab notebooks/
```

2. Ouvrez le notebook souhaité

3. Exécutez les cellules dans l'ordre (ou utilisez "Run All")

## Notes

- Les notebooks utilisent les modules du projet via `sys.path`
- Les chemins de données sont relatifs depuis le dossier `f1bets/`
- Les notebooks peuvent être exécutés séquentiellement ou indépendamment
- Assurez-vous d'avoir exécuté le pipeline ETL avant d'utiliser les notebooks d'analyse

## Structure des données

- `data/raw/` : Données brutes (CSV)
- `data/interim/` : Données nettoyées et enrichies (Parquet)
- `data/processed/` : Features finales pour ML (Parquet)
- `models/advanced/` : Modèles entraînés (joblib)

