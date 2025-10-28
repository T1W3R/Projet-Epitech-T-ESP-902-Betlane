#!/bin/bash

SEASON=${1:-2024}
ROUND=${2:-1}
CIRCUIT_ID=${3:-32}
RAIN=${4:-0}

echo "🏎️  Prédiction automatique après qualifications"
echo "═══════════════════════════════════════════════"
echo "Saison: $SEASON"
echo "Round: $ROUND"
echo "Circuit ID: $CIRCUIT_ID"
echo "Pluie: $([ $RAIN -eq 1 ] && echo 'Oui' || echo 'Non')"
echo ""

echo "📡 Récupération des qualifications..."
QUAL_DATA=$(python3 -m f1bets.data.get_qualifying --season $SEASON --round $ROUND --circuit $CIRCUIT_ID --rain)

if [ $? -ne 0 ]; then
    echo "❌ Erreur lors de la récupération des qualifications"
    exit 1
fi

echo "$QUAL_DATA"
echo ""

echo "🔮 Appel de l'API de prédiction..."
echo ""

curl -X POST 'http://127.0.0.1:8000/predict/future' \
  -H 'accept: application/json' \
  -H 'Content-Type: application/json' \
  -d "$QUAL_DATA"

echo ""
echo ""
echo "✅ Prédiction terminée!"

