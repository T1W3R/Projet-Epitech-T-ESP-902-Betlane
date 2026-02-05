#!/bin/bash

echo "🏎️  PRÉDICTION GP BRÉSIL - 9 NOVEMBRE 2025"
echo "═══════════════════════════════════════════"
echo ""
echo "📅 Date: 9 novembre 2025"
echo "📍 Circuit: Brésil - Interlagos (Circuit ID: 18)"
echo "📊 Round estimé: 21"
echo ""
echo "⚠️  ATTENTION: Ceci utilise des positions de quali ESTIMÉES"
echo "   basées sur les performances 2024"
echo ""
echo "🔮 Pour des prédictions précises:"
echo "   1. Attendez les qualifications (7-8 nov)"
echo "   2. Récupérez les positions sur formula1.com"
echo "   3. Mettez à jour les 'qual_pos' dans cette requête"
echo ""

curl -X POST 'http://127.0.0.1:8000/predict/future' \
  -H 'accept: application/json' \
  -H 'Content-Type: application/json' \
  -d '{
  "season": 2025,
  "round": 21,
  "entries": [
    {"driver_id": "830", "circuit_id": "18", "grid": 1, "qual_pos": 1, "rain_bool": 0},
    {"driver_id": "1", "circuit_id": "18", "grid": 2, "qual_pos": 2, "rain_bool": 0},
    {"driver_id": "844", "circuit_id": "18", "grid": 3, "qual_pos": 3, "rain_bool": 0},
    {"driver_id": "847", "circuit_id": "18", "grid": 4, "qual_pos": 4, "rain_bool": 0},
    {"driver_id": "832", "circuit_id": "18", "grid": 5, "qual_pos": 5, "rain_bool": 0},
    {"driver_id": "9", "circuit_id": "18", "grid": 6, "qual_pos": 6, "rain_bool": 0},
    {"driver_id": "822", "circuit_id": "18", "grid": 7, "qual_pos": 7, "rain_bool": 0},
    {"driver_id": "840", "circuit_id": "18", "grid": 8, "qual_pos": 8, "rain_bool": 0},
    {"driver_id": "4", "circuit_id": "18", "grid": 9, "qual_pos": 9, "rain_bool": 0},
    {"driver_id": "817", "circuit_id": "18", "grid": 10, "qual_pos": 10, "rain_bool": 0}
  ]
}' | python3 -m json.tool

echo ""
echo "💡 Pour ajuster selon météo (pluie):"
echo "   Changez 'rain_bool' de 0 à 1"

