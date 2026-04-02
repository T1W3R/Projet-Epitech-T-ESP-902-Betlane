# Pipeline de données F1Bets

## Vue d'ensemble

Le pipeline transforme les données brutes en features prêtes pour l'entraînement des modèles. Il suit une architecture séquentielle robuste avec étapes de validation.

## Architecture du pipeline

```
fetch.py → ingest.py → clean.py → enrich.py → features.py → split.py → train_*.py
```

## 1. Fetch (Collecte)

**Fichier** : `src/f1bets/data/fetch.py`

**Objectif** : Télécharger les données depuis les sources externes

**Actions** :

- Télécharger Kaggle dataset Formula 1
- Normaliser les colonnes (conversion vers format standard)
- Sauvegarder dans `data/raw/`

**Entrées** : Sources externes (Kaggle, FastF1, Jolpica)
**Sorties** : CSV dans `data/raw/`

**Exemple** :

```python
from f1bets.data.fetch import import_kaggle_formula1
import_kaggle_formula1()
```

**Normalisation** :

- `year` → `season`
- `circuitId` → `circuit_id`
- `driverId` → `driver_id`
- Standardisation des noms de colonnes

## 2. Ingest (Ingestion)

**Fichier** : `src/f1bets/data/ingest.py`

**Objectif** : Charger et valider les données brutes

**Actions** :

- Lire tous les CSV de `data/raw/`
- Valider la présence des colonnes requises
- Merger les tables principales (races, results, qualifying)
- Créer `merged_events` : données fusionnées
- Sauvegarder dans `data/interim/`

**Entrées** : CSV de `data/raw/`
**Sorties** : Parquet dans `data/interim/`

**Validation** :

```python
from f1bets.data.schemas import assert_required_columns
assert_required_columns(df, "results")
```

**Tables fusionnées** :

- results + qualifying (sur season, round, driver_id)
- - races (sur season, round)
- - incidents (si disponible)

## 3. Clean (Nettoyage)

**Fichier** : `src/f1bets/data/clean.py`

**Objectif** : Normaliser les types de données

**Actions** :

- Conversion en Int64 pour saison, round, position
- Conversion en float pour points
- Parsing des temps de tour (Q1, Q2, Q3)
- Normalisation des noms
- Gestion des valeurs manquantes

**Entrées** : Parquet de `data/interim/`
**Sorties** : Parquet nettoyés dans `data/interim/`

**Transformations clés** :

- `parse_lap_time_to_seconds()` : "1:23.456" → 83.456
- Conversion de types stricts
- Standardisation des booléens

**Exemple** :

```python
df["season"] = pd.to_numeric(df["season"], errors="coerce").astype("Int64")
df["q1"] = df["q1"].apply(parse_lap_time_to_seconds)
```

## 4. Enrich (Enrichissement)

**Fichier** : `src/f1bets/data/enrich.py`

**Objectif** : Ajouter des données contextuelles

**Actions** :

- Dériver les incidents depuis le status
- Merger les informations circuits
- Ajouter données météo
- Créer `merged_enriched` : données complètes

**Entrées** : Parquet nettoyés
**Sorties** : `merged_enriched.parquet`

**Enrichissements** :

- Détection DNF via regex sur status
- Informations circiut (pays, caractéristiques)
- Variables météo (température, pluie)

**Exemple** :

```python
dnf = results["status"].str.contains(
    "DNF|Accident|Engine", case=False, regex=True)
incidents["dnf_bool"] = dnf.fillna(False)
```

## 5. Features (Feature Engineering)

**Fichier** : `src/f1bets/data/features.py`

**Objectif** : Calculer les features pour ML

**Actions** :

- Calcul des formes récentes (driver_form_3, driver_form_5)
- Performance historique sur circuit
- Écarts de qualification
- Ajout des targets (podium, top10)
- Créer `train.parquet` : données finales

**Entrées** : `merged_enriched.parquet`
**Sorties** : `train.parquet` dans `data/processed/`

**Mise à jour en cours de saison (API prod)** : régénérer `train.parquet` après nouveaux résultats avec `python -m f1bets fetch --season <ANNÉE> --through train` ou `./scripts/regenerate_processed_train.sh <ANNÉE>`, puis ré-entraîner et redéployer les `.joblib`. Détails : [deployment.md](deployment.md).

**Features calculées** :

- `driver_form_3` : moyenne points sur 3 dernières courses
- `driver_form_5` : moyenne points sur 5 dernières courses
- `team_form_3`, `team_form_5` : formes constructeur
- `circuit_perf_driver` : moyenne position sur ce circuit
- `qual_delta` : grid - qual_pos
- `weather_risk` : pluie = 1, sinon 0

**Targets** :

- `target_podium` : position <= 3
- `target_top10` : position <= 10

**Exemple** :

```python
df["driver_form_3"] = df.groupby("driver_id")["points_shift"].rolling(
    window=3, min_periods=1).mean()
```

## 6. Split (Division temporelle)

**Fichier** : `src/f1bets/data/split.py`

**Objectif** : Diviser train/validation de manière temporelle

**Stratégie** : Division par saison/round pour éviter data leakage

**Entrées** : `train.parquet`
**Sorties** : Masques booléens pour train/valid/test

**Méthode** :

- Train : jusqu'à saison 2019, round 21
- Validation : saison 2020-2021
- Test : saison 2022+

**Exemple** :

```python
train_mask = (df["season"] < 2020) |
             ((df["season"] == 2020) & (df["round"] <= 21))
```

## 7. Training (Entraînement)

**Fichiers** : `src/f1bets/modeling/train_*.py`

**Objectif** : Entraîner les modèles de prédiction

**Modèles existants** :

- `train_baseline.py` : LogisticRegression, RandomForest
- `train_regression.py` : Prédiction position exacte
- `train_dnf.py` : Prédiction abandon
- `train_advanced.py` : XGBoost, LightGBM

**Processus** :

1. Charger `train.parquet`
2. Extraire features et target
3. Appliquer split temporel
4. Entraîner avec calibration
5. Évaluer avec métriques
6. Sauvegarder modèle + métriques

**Sorties** :

- Modèles dans `models/baselines/` ou `models/regression/`
- Métriques dans CSV
- Courbes ROC, PR, calibration

## Exécution du pipeline complet

```bash
python -m f1bets.data.fetch
python -m f1bets.data.ingest
python -m f1bets.data.clean
python -m f1bets.data.enrich
python -m f1bets.data.features
python -m f1bets.modeling.train_baseline --target podium
```

## Validation et tests

Chaque étape inclut des validations :

- Schémas de colonnes vérifiés
- Types de données strictes
- Pas de data leakage (split temporel)
- Métriques d'évaluation standardisées

## Gestion des erreurs

- Fichiers manquants → Création placeholders vides
- Colonnes manquantes → Ajout avec pd.NA
- Types incorrects → Conversion avec errors="coerce"
- Doublons → drop_duplicates sur clés
