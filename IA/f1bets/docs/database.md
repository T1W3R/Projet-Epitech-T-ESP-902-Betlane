# Architecture Base de données PostgreSQL

## Vue d'ensemble

La base de données PostgreSQL stocke toutes les données F1, prédictions, narratives LLM et historiques utilisateurs.

## Schéma

### Tables principales

#### drivers

Informations sur les pilotes F1

- `driver_id` (PK): Identifiant unique
- `code`: Code du pilote (ex: HAM, VER)
- `first_name`, `last_name`: Nom complet
- `nationality`, `date_of_birth`: Informations personnelles

#### teams

Informations sur les écuries

- `constructor_id` (PK): Identifiant unique
- `name`: Nom de l'écurie
- `nationality`: Nationalité de l'écurie

#### circuits

Informations sur les circuits

- `circuit_id` (PK): Identifiant unique
- `name`, `country`, `location`: Localisation
- `latitude`, `longitude`, `altitude`: Coordonnées géographiques

#### races

Liste de tous les Grands Prix

- `race_id` (PK): Identifiant auto-incrémenté
- `season`, `round`: Saison et numéro de course
- `circuit_id` (FK): Circuit
- `date`, `time`: Date et heure
- Sessions: fp1, fp2, fp3, qualifying, sprint

#### results

Résultats des courses

- `result_id` (PK)
- `season`, `round` (FK): Référence vers race
- `driver_id` (FK), `constructor_id` (FK)
- `position`, `points`, `laps`, `grid`
- `fastest_lap_rank`, `status`

#### qualifying

Résultats des qualifications

- `qualy_id` (PK)
- `season`, `round` (FK)
- `driver_id` (FK), `constructor_id` (FK)
- `position`: Position en quali
- `q1`, `q2`, `q3`: Temps par session

#### weather

Conditions météo

- `weather_id` (PK)
- `season`, `round` (FK)
- `air_temp_c`, `track_temp_c`
- `humidity`, `pressure`
- `rain_bool`: Pluie ou non

#### telemetry

Données télémétrie FastF1

- `telemetry_id` (PK)
- `season`, `round` (FK)
- `driver_id` (FK)
- `session_type`: R, Q, FP1, etc.
- `lap_number`, secteurs, temps au tour
- `speed_avg`, `speed_max`
- `drs_used`, `compound`, `tyre_age`

#### predictions

Prédictions des modèles ML

- `prediction_id` (PK)
- `season`, `round` (FK)
- `driver_id` (FK)
- `model_type`: Type de modèle
- `predicted_position`, `proba_podium`, `proba_top10`, `proba_dnf`
- `confidence_score`

#### race_narratives

Analyses narratives générées par LLM

- `narrative_id` (PK)
- `season`, `round` (FK)
- `narrative_text`: Texte de l'analyse
- `model_version`: Version du modèle LLM

#### user_bets

Historique des paris utilisateurs

- `bet_id` (PK)
- `user_id`: Identifiant utilisateur
- `season`, `round` (FK)
- `driver_id` (FK)
- `bet_type`: Type de pari
- `odds`, `outcome`, `result_points`

## Relations

```
races (1) --> (N) results
races (1) --> (N) qualifying
races (1) --> (N) predictions
circuits (1) --> (N) races
drivers (1) --> (N) results
drivers (1) --> (N) qualifying
teams (1) --> (N) results
```

## Configuration

La base PostgreSQL utilise le **port 5433** par défaut pour éviter les conflits avec une installation PostgreSQL locale qui pourrait être sur le port 5432.

L'URL de connexion par défaut est: `postgresql://f1bets:f1bets@127.0.0.1:5433/f1bets`

## Utilisation

### Connexion

```python
from f1bets.database.connection import get_db

with get_db() as db:
    # Utiliser db
    pass
```

### Exemples de requêtes

```python
from f1bets.database.models import Race, Result

with get_db() as db:
    race = db.query(Race).filter(
        Race.season == 2024,
        Race.round == 1
    ).first()

    results = db.query(Result).filter(
        Result.season == 2024,
        Result.round == 1
    ).all()
```

## Migration

Migration depuis Parquet:

```bash
python -m f1bets.database.migrate
```

## Index

Index créés pour optimiser les performances:

- `idx_races_season_round`: Recherche rapide par saison/round
- `idx_results_driver`: Filtrage par pilote
- `idx_predictions_season_round`: Récupération prédictions
- Tous les FK ont des index automatiques
