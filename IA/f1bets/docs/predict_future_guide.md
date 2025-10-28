# Guide: Prédiction de GP Futurs

## Vue d'ensemble

L'endpoint `/predict/future` permet de prédire les résultats d'un GP futur en fournissant les informations de qualification.

## Étape 1: Récupérer les Driver IDs

### Liste des drivers actuels (Saison 2024)

| Driver ID | Pilote           | Équipe       |
| --------- | ---------------- | ------------ |
| 830       | Max Verstappen   | Red Bull     |
| 1         | Lewis Hamilton   | Mercedes     |
| 844       | Charles Leclerc  | Ferrari      |
| 847       | Lando Norris     | McLaren      |
| 832       | Carlos Sainz     | Ferrari      |
| 9         | George Russell   | Mercedes     |
| 822       | Daniel Ricciardo | RB           |
| 840       | Pierre Gasly     | Alpine       |
| 4         | Fernando Alonso  | Aston Martin |
| 817       | Alex Albon       | Williams     |

## Étape 2: Obtenir les positions de qualification

1. Consulter le site officiel F1 après la session de qualification
2. Ou utiliser FastF1 API pour récupérer automatiquement
3. Mettre à jour les champs `qual_pos` et `grid` dans votre requête

## Étape 3: Ajuster selon météo

Paramètre `rain_bool`:

- `0` = Conditions sèches (dry)
- `1` = Conditions de pluie (wet)

Exemple avec pluie:

```bash
{
  "driver_id": "830",
  "grid": 1,
  "qual_pos": 1,
  "rain_bool": 1  # <- Pluie
}
```

## Étape 4: Circuit IDs

| Circuit         | Circuit ID |
| --------------- | ---------- |
| Bahrain         | 1          |
| Saudi Arabia    | 1          |
| Australia       | 1          |
| Spain           | 1          |
| ...             | ...        |
| **Mexico City** | **32**     |

## Exemple complet

```bash
curl -X POST 'http://127.0.0.1:8000/predict/future' \
  -H 'Content-Type: application/json' \
  -d '{
  "season": 2026,
  "round": 20,
  "entries": [
    {
      "driver_id": "830",
      "constructor_id": "red_bull",
      "circuit_id": "32",
      "grid": 1,
      "qual_pos": 1,
      "rain_bool": 0
    }
  ]
}'
```

## 🚀 Automatisation complète avec FastF1

### Endpoint API automatique

Utilisez l'endpoint `/predict/auto` pour tout faire automatiquement:

```bash
curl -X POST 'http://127.0.0.1:8000/predict/auto' \
  -H 'Content-Type: application/json' \
  -d '{
    "season": 2026,
    "round": 20,
    "circuit_id": "32",
    "rain": false
  }'
```

Paramètres:

- `season`: Saison (2026 pour GP futur)
- `round`: Numéro de round (20 pour Mexico City)
- `circuit_id`: ID du circuit (32 = Mexico City)
- `rain`: Conditions de pluie (true/false)

**Note:** Pour l'instant, les qualifs doivent être fournies manuellement via `/predict/future`.
Voir `docs/manual_qualifying_guide.md` pour le guide complet.

### Script shell automatique

Pour utilisation en ligne de commande:

```bash
./scripts/auto_predict_from_qualifying.sh 2026 20 32 0
```

### Module Python standalone

Récupération manuelle des qualifs:

```bash
python -m f1bets.data.get_qualifying --season 2026 --round 20 --circuit 32
```

Cela récupère automatiquement depuis FastF1 et formate pour l'API.

## Notes

- Les prédictions utilisent l'historique jusqu'à la saison/round spécifié
- Les driver_ids doivent exister dans l'historique pour calculer les formes
- Les probabilités sont calibrées via isotonic regression
