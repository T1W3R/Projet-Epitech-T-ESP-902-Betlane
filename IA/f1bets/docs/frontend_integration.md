# Guide d'Intégration Frontend - F1Bets API

## Quick Start

### 1. Base URL

```javascript
const API_BASE = "http://127.0.0.1:8000";
```

### 2. Health Check

```javascript
async function checkAPI() {
  const response = await fetch(`${API_BASE}/health`);
  const data = await response.json();
  console.log(data); // { status: "ok", models: [...] }
}
```

---

## Exemples React

### Composant Predictions

```jsx
import React, { useState } from "react";

function Predictions({ season, round, entries }) {
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchPredictions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/predict/auto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          season,
          round,
          entries,
        }),
      });
      const data = await response.json();
      setPredictions(data.items);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button onClick={fetchPredictions} disabled={loading}>
        {loading ? "Calcul..." : "Prédire"}
      </button>

      {predictions.map((item) => (
        <div key={item.driver_id}>
          <strong>Driver {item.driver_id}</strong>
          <div>Podium: {(item.proba_podium * 100).toFixed(1)}%</div>
          <div>Top10: {(item.proba_top10 * 100).toFixed(1)}%</div>
        </div>
      ))}
    </div>
  );
}

export default Predictions;
```

### Composant Suggestions

```jsx
import React, { useState, useEffect } from "react";

function Suggestions({ userId, season, round }) {
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    const fetchSuggestions = async () => {
      const response = await fetch(`${API_BASE}/suggest/advanced`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          season,
          round,
          top_n: 5,
        }),
      });
      const data = await response.json();
      setSuggestions(data.items);
    };

    fetchSuggestions();
  }, [userId, season, round]);

  return (
    <div>
      <h2>Suggestions de Paris</h2>
      {suggestions.map((item, index) => (
        <div key={item.driver_id}>
          <span>#{index + 1}</span>
          <strong> Driver {item.driver_id}</strong>
          <div>Score: {(item.score * 100).toFixed(1)}%</div>
        </div>
      ))}
    </div>
  );
}

export default Suggestions;
```

### Composant Narrative

```jsx
function Narrative({ season, round, predictions }) {
  const [narrative, setNarrative] = useState("");

  const generateNarrative = async () => {
    const response = await fetch(`${API_BASE}/predict/narrative`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        season,
        round,
        predictions,
      }),
    });
    const data = await response.json();
    setNarrative(data.narrative);
  };

  return (
    <div>
      <button onClick={generateNarrative}>Générer Analyse</button>
      {narrative && <p>{narrative}</p>}
    </div>
  );
}
```

---

## Exemples TypeScript

### Types

```typescript
interface DriverProba {
  driver_id: string;
  proba_podium: number;
  proba_top10: number;
}

interface PredictResponse {
  items: DriverProba[];
}

interface FutureEntry {
  driver_id: string;
  circuit_id?: string;
  grid?: number;
  qual_pos?: number;
  rain_bool?: number;
}

interface FuturePredictRequest {
  season: number;
  round: number;
  entries: FutureEntry[];
}
```

### Service API

```typescript
class F1BetsAPI {
  private baseUrl = "http://127.0.0.1:8000";

  async predictFuture(request: FuturePredictRequest): Promise<PredictResponse> {
    const response = await fetch(`${this.baseUrl}/predict/auto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }

    return response.json();
  }

  async suggestAdvanced(userId: string, season: number, round: number) {
    const response = await fetch(`${this.baseUrl}/suggest/advanced`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        season,
        round,
        top_n: 5,
      }),
    });

    return response.json();
  }

  async generateNarrative(season: number, round: number, predictions: any) {
    const response = await fetch(`${this.baseUrl}/predict/narrative`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ season, round, predictions }),
    });

    return response.json();
  }
}

export const f1BetsAPI = new F1BetsAPI();
```

---

## Exemples Python

### Client Python

```python
import requests

API_BASE = "http://127.0.0.1:8000"

class F1BetsClient:
    def __init__(self, base_url=API_BASE):
        self.base_url = base_url

    def predict_future(self, season, round_, entries):
        """Prédit pour un GP futur"""
        response = requests.post(
            f"{self.base_url}/predict/auto",
            json={
                "season": season,
            "round": round_,
                "entries": entries
            }
        )
        return response.json()

    def suggest(self, user_id, season, round_, top_n=5):
        """Suggestions de paris"""
        response = requests.post(
            f"{self.base_url}/suggest/advanced",
            json={
                "user_id": user_id,
                "season": season,
                "round": round_,
                "top_n": top_n
            }
        )
        return response.json()

    def generate_narrative(self, season, round_, predictions):
        """Génère une analyse narrative"""
        response = requests.post(
            f"{self.base_url}/predict/narrative",
            json={
                "season": season,
                "round": round_,
                "predictions": predictions
            }
        )
        return response.json()

client = F1BetsClient()

# Exemple d'utilisation
predictions = client.predict_future(
    season=2025,
    round_=21,
    entries=[
        {"driver_id": "830", "grid": 1, "qual_pos": 1, "rain_bool": 0},
        {"driver_id": "1", "grid": 2, "qual_pos": 2, "rain_bool": 0}
    ]
)

print(predictions)
```

---

## Exemples cURL

### Voir le fichier `docs/backend_guide.md` pour tous les exemples cURL

### Recap des principales commandes

```bash
# Prédire GP futur
curl -X POST http://127.0.0.1:8000/predict/auto \
  -H "Content-Type: application/json" \
  -d '{"season": 2025, "round": 21, "entries": [...]}'

# Suggestions
curl -X POST http://127.0.0.1:8000/suggest/advanced \
  -H "Content-Type: application/json" \
  -d '{"user_id": "user_123", "season": 2025, "round": 21}'

# Narrative
curl -X POST http://127.0.0.1:8000/predict/narrative \
  -H "Content-Type: application/json" \
  -d '{"season": 2025, "round": 21, "predictions": {...}}'
```

---

## Error Handling

### Exemple React avec Error Handling

```jsx
async function fetchPredictions() {
  try {
    const response = await fetch(`${API_BASE}/predict/auto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ season: 2025, round: 21, entries: [] }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || "API Error");
    }

    return await response.json();
  } catch (error) {
    console.error("Prediction failed:", error.message);
    throw error;
  }
}
```

---

## Structuration Frontend

### Organisation Recommandée

```
frontend/
├── src/
│   ├── api/
│   │   └── f1bets.ts          # Client API
│   ├── components/
│   │   ├── Predictions.tsx
│   │   ├── Suggestions.tsx
│   │   └── Narrative.tsx
│   ├── types/
│   │   └── api.ts              # Types TypeScript
│   └── hooks/
│       └── usePredictions.ts   # React hooks
```

---

**Guide Frontend - Version 1.0**
