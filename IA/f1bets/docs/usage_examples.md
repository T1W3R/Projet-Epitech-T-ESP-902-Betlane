# Guide d'utilisation et exemples

## Vue d'ensemble

Ce guide présente des exemples concrets d'utilisation du système F1Bets pour prédire les résultats de courses de Formule 1.

## 1. Pipeline complet de A à Z

### Installation et préparation

```bash
cd f1bets
pip install -e ".[dev,xgboost,lgbm]"

python -m f1bets.data.fetch
python -m f1bets.data.ingest
python -m f1bets.data.clean
python -m f1bets.data.enrich
python -m f1bets.data.features
```

### Entraînement des modèles

```bash
python -m f1bets.modeling.train_baseline --target podium
python -m f1bets.modeling.train_baseline --target top10
python -m f1bets.modeling.train_dnf
python -m f1bets.modeling.train_regression --model rf
python -m f1bets.modeling.train_advanced --target podium --model xgboost
```

### Lancement de l'API

```bash
uvicorn f1bets.api.main:app --reload
```

## 2. Prédiction historique (données existantes)

### Exemple : GP de Monaco 2021

```python
import requests

response = requests.post(
    "http://localhost:8000/predict",
    json={"season": 2021, "round": 5}
)
data = response.json()

for item in data["items"]:
    print(f"{item['driver_id']}: podium={item['proba_podium']:.2%}, top10={item['proba_top10']:.2%}")
```

### Exemple : Prédiction complète

```python
import requests

response = requests.post(
    "http://localhost:8000/predict/complete",
    json={"season": 2024, "round": 1}
)
data = response.json()

for item in data["items"][:5]:
    print(f"{item['driver_id']}")
    print(f"  Position estimée: {item['predicted_position']:.1f}")
    print(f"  Podium: {item['proba_podium']:.1%}")
    print(f"  Top 10: {item['proba_top10']:.1%}")
    print(f"  Abandon: {item['proba_dnf']:.1%}")
```

## 3. Prédiction de position exacte

```python
import requests

response = requests.post(
    "http://localhost:8000/predict/position",
    json={"season": 2024, "round": 10}
)
data = response.json()

predictions = sorted(data["items"], key=lambda x: x["predicted_position"])
for pred in predictions[:10]:
    print(f"P{int(pred['predicted_position'])}: {pred['driver_id']}")
```

## 4. Prédiction DNF (abandon)

```python
import requests

response = requests.post(
    "http://localhost:8000/predict/dnf",
    json={"season": 2024, "round": 10}
)
data = response.json()

risky = sorted(data["items"], key=lambda x: x["proba_dnf"], reverse=True)
print("Pilotes à risque d'abandon:")
for item in risky[:5]:
    print(f"  {item['driver_id']}: {item['proba_dnf']:.1%}")
```

## 5. Recommandations de paris

### Recommandation basique

```python
import requests

response = requests.post(
    "http://localhost:8000/suggest/basic",
    json={
        "friend_group_id": "groupe_123",
        "season": 2024,
        "round": 10,
        "top_n": 5
    }
)
data = response.json()

print("Top 5 recommandations:")
for item in data["items"]:
    print(f"{item['driver_id']}: score={item['score']:.2f}")
```

### Recommandation hybride

```python
import requests

response = requests.post(
    "http://localhost:8000/suggest/hybrid",
    json={
        "user_id": "user_456",
        "season": 2024,
        "round": 10,
        "top_n": 3
    }
)
data = response.json()

for item in data["items"]:
    print(f"{item['driver_id']}: score={item['score']:.2f}")
    print(f"  podium={item['proba_podium']:.1%}, top10={item['proba_top10']:.1%}")
```

## 6. Prédiction future (avant qualifications)

### Préparer les données d'entrée

```python
import requests
import pandas as pd

entries = [
    {"driver_id": "1", "constructor_id": "red_bull", "circuit_id": "monza"},
    {"driver_id": "2", "constructor_id": "red_bull", "circuit_id": "monza"},
    {"driver_id": "3", "constructor_id": "ferrari", "circuit_id": "monza"},
]

response = requests.post(
    "http://localhost:8000/predict/future",
    json={
        "season": 2024,
        "round": 13,
        "entries": entries
    }
)
data = response.json()

for item in data["items"]:
    print(f"{item['driver_id']}: {item['proba_podium']:.1%}")
```

### Avec météo prédite

```python
entries_with_weather = [
    {
        "driver_id": "1",
        "constructor_id": "red_bull",
        "circuit_id": "monza",
        "grid": 2,
        "qual_pos": 1,
        "rain_bool": 0
    },
]
```

## 7. Analyse locale (sans API)

### Charger les données

```python
import pandas as pd
from f1bets.config import PROCESSED_DIR

df = pd.read_parquet(PROCESSED_DIR / "train.parquet")
print(df.head())
```

### Calculer manuellement les features

```python
from f1bets.data.features import add_rolling_forms, add_qual_delta

df_features = add_rolling_forms(df)
df_features = add_qual_delta(df_features)
```

### Prédire localement

```python
from joblib import load
from f1bets.config import BASELINES_DIR

model = load(BASELINES_DIR / "podium" / "rf_cal.joblib")
X = df_features[["grid", "qual_pos", "driver_form_3", ...]].fillna(0)
probas = model.predict_proba(X)[:, 1]
```

## 8. Visualisation des résultats

### Diagramme de prédictions

```python
import matplotlib.pyplot as plt
import requests

response = requests.post(
    "http://localhost:8000/predict/complete",
    json={"season": 2024, "round": 10}
)
data = response.json()

drivers = [item["driver_id"] for item in data["items"]]
positions = [item["predicted_position"] for item in data["items"] if item["predicted_position"]]

plt.figure(figsize=(10, 6))
plt.barh(drivers[:10], sorted(positions)[:10])
plt.xlabel("Position prédite")
plt.title("Top 10 prédictions de position")
plt.tight_layout()
plt.savefig("predictions.png")
```

### Heatmap des probabilités

```python
import seaborn as sns
import pandas as pd

df_heatmap = pd.DataFrame(data["items"])
df_heatmap = df_heatmap.pivot_table(
    values="proba_podium",
    index="driver_id",
    columns="driver_id"
)

sns.heatmap(df_heatmap, annot=True, fmt=".2f")
plt.savefig("proba_heatmap.png")
```

## 9. Validation des modèles

### Comparer plusieurs modèles

```python
from f1bets.modeling.train_baseline import main as train_baseline
from f1bets.modeling.train_advanced import main as train_advanced

import sys
sys.argv = ["train_baseline", "--target", "podium", "--fast"]
train_baseline()

sys.argv = ["train_advanced", "--target", "podium", "--model", "xgboost", "--fast"]
train_advanced()
```

### Analyser les métriques

```python
import pandas as pd
from f1bets.config import BASELINES_DIR

metrics = pd.read_csv(BASELINES_DIR / "metrics" / "metrics.csv")
print(metrics.groupby("model").mean())
```

## 10. Optimisation avec Optuna

```python
import optuna
from sklearn.model_selection import cross_val_score
from xgboost import XGBClassifier

def objective(trial):
    params = {
        'n_estimators': trial.suggest_int('n_estimators', 100, 500),
        'max_depth': trial.suggest_int('max_depth', 3, 10),
        'learning_rate': trial.suggest_float('learning_rate', 0.01, 0.1),
    }
    model = XGBClassifier(**params)
    scores = cross_val_score(model, X_train, y_train, cv=3)
    return scores.mean()

study = optuna.create_study(direction='maximize')
study.optimize(objective, n_trials=50)
print(study.best_params)
```

## 11. Déploiement production

### API avec Docker

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN pip install -e ".[dev,xgboost,lgbm]"
CMD ["uvicorn", "f1bets.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Monitoring

```python
@app.middleware("http")
async def log_requests(request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration = time.time() - start_time
    logger.info(f"{request.method} {request.url} - {duration:.3f}s")
    return response
```

## 12. Cas d'usage avancés

### Prédiction saison complète

```python
all_predictions = []
for round_num in range(1, 23):
    response = requests.post(
        "http://localhost:8000/predict",
        json={"season": 2024, "round": round_num}
    )
    all_predictions.append(response.json())
```

### Simulation de championnat

```python
points_map = {1: 25, 2: 18, 3: 15, 4: 12, 5: 10, 6: 8, 7: 6, 8: 4, 9: 2, 10: 1}

total_points = {}
for predictions in all_predictions:
    for item in predictions["items"]:
        if item["predicted_position"] <= 10:
            driver = item["driver_id"]
            points = points_map.get(int(item["predicted_position"]), 0)
            total_points[driver] = total_points.get(driver, 0) + points

sorted_drivers = sorted(total_points.items(), key=lambda x: x[1], reverse=True)
for driver, points in sorted_drivers:
    print(f"{driver}: {points} points")
```

## 13. Export des résultats

```python
import json

response = requests.post(
    "http://localhost:8000/predict/complete",
    json={"season": 2024, "round": 10}
)

with open("predictions_gp10.json", "w") as f:
    json.dump(response.json(), f, indent=2)
```

## 14. Intégration dans une app React

```javascript
const predictRace = async (season, round) => {
  const response = await fetch("http://localhost:8000/predict/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ season, round }),
  });
  const data = await response.json();
  return data.items;
};

const PredictionsComponent = () => {
  const [predictions, setPredictions] = useState([]);

  useEffect(() => {
    predictRace(2024, 10).then(setPredictions);
  }, []);

  return (
    <div>
      {predictions.map((p) => (
        <div key={p.driver_id}>
          {p.driver_id}: P{p.predicted_position?.toFixed(1)}
        </div>
      ))}
    </div>
  );
};
```
