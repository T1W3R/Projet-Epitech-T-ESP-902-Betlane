# Features de prédiction F1

## Vue d'ensemble

Ce document décrit toutes les features utilisées pour les prédictions F1. Les features sont calculées dans `src/f1bets/data/features.py`.

## Features existantes (baselines)

### 1. Features de positionnement

#### grid

- **Type** : Int64
- **Description** : Position sur la grille de départ
- **Plage** : 1-20
- **Calcul** : Directement depuis `results.grid`
- **Usage** : Indicateur principal de performance avant course

#### qual_pos

- **Type** : Int64
- **Description** : Position obtenue en qualification
- **Plage** : 1-20
- **Calcul** : Directement depuis `qualifying.qual_pos`
- **Usage** : Performance en qualification

#### qual_delta

- **Type** : Int64
- **Description** : Différence entre qual_pos et grid
- **Plage** : Généralement -5 à +5
- **Calcul** : `qual_pos - grid`
- **Usage** : Pénalités/améliorations entre quali et grid

**Interprétation** :

- `qual_delta > 0` : Pénalité (grid pire que quali)
- `qual_delta < 0` : Amélioration (grid meilleur que quali)
- `qual_delta = 0` : Pas de changement

### 2. Features de forme (driver)

#### driver_form_3

- **Type** : Float
- **Description** : Moyenne de points sur les 3 dernières courses
- **Plage** : 0-25 (max points/course)
- **Calcul** : Rolling mean window=3 sur `points` shifted
- **Usage** : Forme récente court terme

#### driver_form_5

- **Type** : Float
- **Description** : Moyenne de points sur les 5 dernières courses
- **Plage** : 0-25
- **Calcul** : Rolling mean window=5 sur `points` shifted
- **Usage** : Forme récente moyen terme

**Note** : `points.shift(1)` permet de ne pas utiliser le résultat de la course courante.

**Exemple** :

```python
df["driver_points_shift"] = df.groupby("driver_id")["points"].shift(1)
df["driver_form_3"] = df.groupby("driver_id")["driver_points_shift"].rolling(
    window=3, min_periods=1).mean()
```

### 3. Features de forme (constructeur)

#### team_form_3

- **Type** : Float
- **Description** : Moyenne de points constructeur sur 3 courses
- **Calcul** : Similaire à driver_form_3, groupby `constructor_id`
- **Usage** : Performance récente de l'équipe

#### team_form_5

- **Type** : Float
- **Description** : Moyenne de points constructeur sur 5 courses
- **Calcul** : Similaire à driver_form_5, groupby `constructor_id`
- **Usage** : Performance constructeur moyen terme

**Note** : Les points constructeurs sont sommmés des deux pilotes.

### 4. Features de circuit

#### circuit_perf_driver

- **Type** : Float
- **Description** : Position moyenne du pilote sur ce circuit
- **Plage** : 1-20
- **Calcul** : Moyenne cumulée des positions précédentes par pilote/circuit
- **Usage** : Performance historique sur circuit spécifique

**Calcul détaillé** :

```python
pos_prev = df.groupby(["driver_id", "circuit_id"])['position'].shift(1)
cum_sum = pos_prev.groupby([df["driver_id"], df["circuit_id"]]).cumsum()
cum_cnt = pos_prev.notna().groupby([df["driver_id"], df["circuit_id"]]).cumsum()
circuit_perf_driver = cum_sum / cum_cnt
```

**Interprétation** :

- `circuit_perf_driver < 5` : Pilote performe bien sur ce circuit
- `circuit_perf_driver > 15` : Circuit difficile pour ce pilote

### 5. Features météo

#### weather_risk

- **Type** : Int
- **Description** : Indicateur de pluie
- **Plage** : 0 (sec) ou 1 (pluie)
- **Calcul** : `rain_bool` converti en int
- **Usage** : Incertitude météorologique

**Impact** : Augmente généralement la variance des résultats.

## Targets (variables cibles)

### target_podium

- **Type** : Int
- **Description** : Position finale <= 3
- **Plage** : 0 (non-podium) ou 1 (podium)
- **Calcul** : `(position <= 3).astype(int)`
- **Usage** : Classification podium

### target_top10

- **Type** : Int
- **Description** : Position finale <= 10
- **Plage** : 0 ou 1
- **Calcul** : `(position <= 10).astype(int)`
- **Usage** : Classification points

## Nouvelles features (à implémenter)

### teammate_gap

- **Type** : Float
- **Description** : Écart moyen de position avec le coéquipier
- **Calcul** : Pour chaque course, position_pilote - position_coéquipier
- **Usage** : Performance relative au sein de l'équipe

### team_dominance

- **Type** : Float
- **Description** : Pourcentage des points de l'équipe par rapport au total de la saison
- **Plage** : 0-100
- **Calcul** : `100 * team_points_season / total_points_season`
- **Usage** : Dominance de l'équipe dans le championnat

### driver_consistency

- **Type** : Float
- **Description** : Écart-type des positions récentes
- **Calcul** : Rolling std des positions sur 5 courses
- **Usage** : Régularité du pilote

### circuit_type

- **Type** : Int (one-hot encodé)
- **Description** : Type de circuit (street/normal/high_speed)
- **Usage** : Adaptation du pilote au type de circuit

### overtake_difficulty

- **Type** : Float
- **Description** : Score de difficulté de dépassement
- **Calcul** : Basé sur historique de dépassements
- **Usage** : Impact de la grid sur le résultat

### temp_delta

- **Type** : Float
- **Description** : Différence température air - piste
- **Usage** : Impact thermique sur performance

### season_progress

- **Type** : Float
- **Description** : Progression dans la saison (round / total_rounds)
- **Plage** : 0-1
- **Usage** : Évolution des enjeux

### championship_pressure

- **Type** : Float
- **Description** : Écart de points avec le leader
- **Usage** : Pression psychologique

## Feature selection

Les 9 features actuelles sont choisies pour leur :

- **Pertinence** : Impact mesuré sur résultat
- **Disponibilité** : Disponibles avant la course
- **Stabilité** : Pas de leakage temporel
- **Interprétabilité** : Faciles à comprendre

## Distribution des features

### Stats descriptives typiques

| Feature             | Mean | Std  | Min | Max |
| ------------------- | ---- | ---- | --- | --- |
| grid                | 10.5 | 5.8  | 1   | 20  |
| driver_form_3       | 6.2  | 7.4  | 0   | 25  |
| team_form_3         | 12.4 | 14.8 | 0   | 50  |
| circuit_perf_driver | 10.5 | 6.2  | 1   | 20  |
| weather_risk        | 0.15 | 0.36 | 0   | 1   |

## Gestion des valeurs manquantes

- NaN → 0 (conservatif)
- **grid** manquant → remplacé par qual_pos
- **circuit_perf_driver** manquant → moyenne par driver
- **forms** manquantes → 0 (pas d'historique)

## Feature engineering pour prédiction future

Pour prédire un GP futur, les features sont recalculées avec l'historique uniquement :

```python
def build_future_features(history_df, season, round_, entries_df):
    hist = history_df[sort_key(history_df) < target_key]
    hist = add_rolling_forms(hist)
    hist = add_circuit_perf_driver(hist)
    last_driver_forms = hist.groupby("driver_id").tail(1)
    entries = entries_df.merge(last_driver_forms, on="driver_id")
    return features
```

Cela garantit qu'aucune information "future" n'est utilisée.
