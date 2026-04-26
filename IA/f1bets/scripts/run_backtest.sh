#!/usr/bin/env bash
# Backtest historique (Brier, log loss, Spearman par GP). Options supplémentaires : "$@"
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export PYTHONPATH="${PYTHONPATH:-}:$ROOT/src"
PY="${PYTHON:-python3}"
exec "$PY" -m f1bets.modeling.backtest "$@"
