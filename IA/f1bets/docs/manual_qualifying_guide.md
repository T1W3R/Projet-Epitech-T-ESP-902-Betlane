# Guide: Prédiction avec qualifications manuelles

## Vue d'ensemble

Pour les GP futurs, vous devez fournir les positions de qualification depuis le site officiel F1: https://www.formula1.com

## Étape 1: Récupérer les positions de qualification

1. Allez sur https://www.formula1.com
2. Naviguez vers le GP du Mexique (26 octobre 2026)
3. Ouvrez la section "Qualifying"
4. Notez les positions de chaque pilote

## Étape 2: Prédire avec /predict/future

Utilisez l'endpoint `/predict/future` avec les positions réelles:

```bash
curl -X POST 'http://127.0.0.1:8000/predict/future' \
  -H 'Content-Type: application/json' \
  -d '{
  "season": 2026,
  "round": 20,
  "entries": [
    {"driver_id": "830", "circuit_id": "32", "grid": 1, "qual_pos": 1, "rain_bool": 0},
    {"driver_id": "1", "circuit_id": "32", "grid": 2, "qual_pos": 2, "rain_bool": 0},
    {"driver_id": "844", "circuit_id": "32", "grid": 3, "qual_pos": 3, "rain_bool": 0}
  ]
}'
```

## Mapping des drivers

| Code | Driver ID | Pilote          |
| ---- | --------- | --------------- |
| VER  | 830       | Max Verstappen  |
| HAM  | 1         | Lewis Hamilton  |
| LEC  | 844       | Charles Leclerc |
| NOR  | 847       | Lando Norris    |
| SAI  | 832       | Carlos Sainz    |

## Conditions météo

- `rain_bool: 0` = Conditions sèches
- `rain_bool: 1` = Conditions de pluie

## Avantages

- ✅ Données 100% officielles du site F1
- ✅ Pas de dépendance externe
- ✅ Contrôle total sur les données
- ✅ Mise à jour rapide après quali
