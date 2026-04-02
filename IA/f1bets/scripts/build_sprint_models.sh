#!/usr/bin/env bash
set -e
export PYTHONPATH=src
cd "$(dirname "$0")/.."

echo "=== Fetch sprint data ==="
uv run python -m f1bets.data.fetch_season --sprints

echo "=== Build train_sprint.parquet ==="
uv run python -c "
from f1bets.data.features import build_train_dataset
build_train_dataset('sprint')
"

echo "=== Train sprint models ==="
uv run python -m f1bets.modeling.train_lightgbm --target podium --session sprint
uv run python -m f1bets.modeling.train_lightgbm --target top10 --session sprint
uv run python -m f1bets.modeling.train_ranking --session sprint

echo "=== Done. Test prédiction sprint Miami ==="
uv run python scripts/predict_next_race.py --session sprint
