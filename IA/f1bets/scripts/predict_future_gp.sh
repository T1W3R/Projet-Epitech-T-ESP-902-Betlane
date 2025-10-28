#!/bin/bash

SEASON=2026
ROUND=20
CIRCUIT_ID=32

echo "🏎️  Prédiction GP Future"
echo "════════════════════════════════════════"
echo "Saison: $SEASON"
echo "Round: $ROUND"
echo "Circuit: Mexico City (ID: $CIRCUIT_ID)"
echo ""
echo "📝 Instructions:"
echo "  1. Remplacez les qual_pos par les positions de qualif réelles"
echo "  2. Ajustez rain_bool selon les conditions météo (0=sec, 1=pluie)"
echo "  3. Utilisez les driver_ids de la saison en cours"
echo ""

curl -X POST 'http://127.0.0.1:8000/predict/future' \
  -H 'accept: application/json' \
  -H 'Content-Type: application/json' \
  -d "{
  \"season\": $SEASON,
  \"round\": $ROUND,
  \"entries\": [
    {\"driver_id\": \"830\", \"constructor_id\": \"red_bull\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 1, \"qual_pos\": 1, \"rain_bool\": 0},
    {\"driver_id\": \"1\", \"constructor_id\": \"mercedes\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 2, \"qual_pos\": 2, \"rain_bool\": 0},
    {\"driver_id\": \"844\", \"constructor_id\": \"ferrari\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 3, \"qual_pos\": 3, \"rain_bool\": 0},
    {\"driver_id\": \"847\", \"constructor_id\": \"mclaren\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 4, \"qual_pos\": 4, \"rain_bool\": 0},
    {\"driver_id\": \"832\", \"constructor_id\": \"ferrari\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 5, \"qual_pos\": 5, \"rain_bool\": 0},
    {\"driver_id\": \"9\", \"constructor_id\": \"mercedes\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 6, \"qual_pos\": 6, \"rain_bool\": 0},
    {\"driver_id\": \"822\", \"constructor_id\": \"alp_tauri\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 7, \"qual_pos\": 7, \"rain_bool\": 0},
    {\"driver_id\": \"840\", \"constructor_id\": \"alpine\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 8, \"qual_pos\": 8, \"rain_bool\": 0},
    {\"driver_id\": \"4\", \"constructor_id\": \"aston_martin\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 9, \"qual_pos\": 9, \"rain_bool\": 0},
    {\"driver_id\": \"817\", \"constructor_id\": \"williams\", \"circuit_id\": \"$CIRCUIT_ID\", \"grid\": 10, \"qual_pos\": 10, \"rain_bool\": 0}
  ]
}" | python3 -m json.tool

echo ""
echo "💡 Pour ajuster selon météo:"
echo "  • Sec (dry): rain_bool = 0"
echo "  • Pluie (wet): rain_bool = 1"
echo ""

