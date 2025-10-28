# Sources de données F1

## Vue d'ensemble

Le système F1Bets utilise plusieurs sources de données pour alimenter le pipeline de prédiction. Ces sources complémentaires couvrent les données historiques, les informations temps réel et les métadonnées.

## 1. Kaggle Formula 1 Dataset

**Source principale pour données historiques**

- **Nom du dataset** : `melissamonfared/formula-1`
- **Période couverte** : 1950-2024
- **Méthode d'accès** : `kagglehub.dataset_download()`
- **Fichiers utilisés** :
  - `circuits.csv` : 77 circuits
  - `races.csv` : tous les GP
  - `results.csv` : résultats de chaque pilote
  - `qualifying.csv` : positions de qualification

**Avantages** :

- Historique complet depuis 1950
- Données normalisées et standardisées
- Mises à jour régulières
- Téléchargement automatique via kagglehub

**Limitations** :

- Pas de données météo détaillées
- Pas de données télémétriques
- Pas de données temps réel

**Usage dans le code** :

```python
from f1bets.data.fetch import import_kaggle_formula1
import_kaggle_formula1()
```

## 2. FastF1 Python Package

**Source pour données temps réel et détaillées**

- **Package** : `fastf1`
- **Documentation** : https://theoehrly.github.io/Fast-F1/
- **Période** : 2018-présent
- **Données disponibles** :
  - Temps de qualification par segment (Q1, Q2, Q3)
  - Données météo (température air/piste, pluie)
  - Télémétrie lap-by-lap
  - Données pilotes (numéro, code, nom)
  - Position par tour en course

**Avantages** :

- Données très détaillées et précises
- Mise à jour en temps réel
- Accès à la télémétrie
- API Python native

**Limitations** :

- Données limitées aux saisons récentes
- Nécessite une connexion internet pour chaque requête
- Cache requis pour performance

**Usage dans le code** :

```python
import fastf1

session = fastf1.get_session(2024, 1, "R")
session.load()
drivers = session.drivers
```

## 3. Jolpica-F1 API

**API REST alternative à Ergast**

- **Base URL** : `https://api.jolpi.ca/ergast/f1/`
- **Format** : JSON
- **Compatibilité** : Compatible avec l'ancienne API Ergast
- **Endpoints utilisés** :
  - `/{season}/{round}/drivers.json` : Liste des pilotes
  - `/{season}/drivers.json` : Tous les pilotes d'une saison
  - Documentation : https://github.com/jolpica/jolpica-f1

**Avantages** :

- API gratuite et publique
- Aucune authentification requise
- Compatible avec Ergast
- Mises à jour rapides

**Limitations** :

- Pas de cache côté serveur
- Limite de requêtes non documentée
- Endpoints limités comparés à FastF1

**Usage dans le code** :

```python
from f1bets.data.drivers import get_drivers_jolpica
drivers_df = get_drivers_jolpica(season=2024, round_=1)
```

## 4. Architecture des données

### Flux de données

```
1. Kaggle (données historiques) → fetch.py → raw/
2. FastF1 (données temps réel) → fetch.py → raw/
3. Jolpica (liste pilotes) → drivers.py → utilisé directement
```

### Structure des tables

**raw/**

- `circuits.csv` : Information sur les circuits
- `races.csv` : Liste des courses
- `results.csv` : Résultats des pilotes
- `qualifying.csv` : Qualifications
- `weather.csv` : Données météo (optionnel)
- `incidents.csv` : Abandons et incidents (optionnel)

**interim/**

- Données nettoyées et normalisées
- Format Parquet pour performance

**processed/**

- Données enrichies avec features calculées
- Prêtes pour l'entraînement

## 5. Recommandations d'utilisation

### Pour données historiques

Utiliser **Kaggle** : complète, normalisée, téléchargeable une fois

### Pour données temps réel

Utiliser **FastF1** : précision maximale, télémétrie disponible

### Pour liste de pilotes simple

Utiliser **Jolpica** : léger, rapide, API REST

### Pour production

1. Télécharger Kaggle initialement
2. Enrichir avec FastF1 pour météo/télémétrie
3. Utiliser Jolpica comme fallback si FastF1 indisponible

## 6. Environnement et configuration

### Variables d'environnement

```bash
export F1BETS_FETCH_SOURCE=kaggle  # ou fastf1
export F1BETS_DATA_DIR=/path/to/data
```

### Dépendances requises

```toml
[project.optional-dependencies]
fetch = ["kagglehub", "fastf1"]
```

### Installation

```bash
pip install -e ".[fetch]"
```

## 7. Gestion du cache

FastF1 utilise un cache local pour éviter les téléchargements répétés :

```python
import fastf1
fastf1.Cache.enable_cache('./f1_cache')
```

Recommandation : activer le cache en développement pour réduire les requêtes API.
