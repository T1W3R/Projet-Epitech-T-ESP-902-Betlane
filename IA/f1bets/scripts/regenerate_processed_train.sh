#!/usr/bin/env bash
# Régénère data/processed/train.parquet après mise à jour des sources (saison courante).
# Usage : ./scripts/regenerate_processed_train.sh 2026
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
SEASON="${1:?Usage: $0 <season>}"
export PYTHONPATH="${PYTHONPATH:-}:$ROOT/src"
PY="${PYTHON:-python3}"
exec "$PY" -m f1bets fetch --season "$SEASON" --through train
