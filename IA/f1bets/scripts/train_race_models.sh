#!/usr/bin/env bash
# Entraîne podium, top10, dnf (LGBM calibré) puis ranker — refit final sur tout train.parquet.
#
# Usage (depuis la racine du paquet f1bets) :
#   ./scripts/train_race_models.sh
#
# Prédictions « futurs GP » (ex. Miami 2026) : données à jour + poids récents sur le refit final LGBM.
#   REFRESH_SEASON=2026 RECENCY_SCALE=2.5 ./scripts/train_race_models.sh
# (équivalent manuel : ./scripts/regenerate_processed_train.sh 2026 puis ce script avec RECENCY_SCALE.)
#
# Variables :
#   REFRESH_SEASON   — si défini (ex. 2026), lance fetch --through train avant l’entraînement
#   RECENCY_SCALE    — si défini et ≠ 0, passe --recency-scale aux LGBM (privilégie saisons récentes)
#   TRAIN_DNF=0      — ne pas entraîner le modèle DNF
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export PYTHONPATH="${ROOT}/src"

if [[ -n "${REFRESH_SEASON:-}" ]]; then
  echo "→ Rafraîchissement données + train.parquet (saison ${REFRESH_SEASON})"
  uv run python -m f1bets fetch --season "${REFRESH_SEASON}" --through train
fi

LGBM_EXTRA=()
if [[ -n "${RECENCY_SCALE:-}" && "${RECENCY_SCALE}" != "0" ]]; then
  LGBM_EXTRA=(--recency-scale "${RECENCY_SCALE}")
fi

uv run python -m f1bets.modeling.train_lightgbm --target podium "${LGBM_EXTRA[@]}"
uv run python -m f1bets.modeling.train_lightgbm --target top10 "${LGBM_EXTRA[@]}"

if [[ "${TRAIN_DNF:-1}" != "0" ]]; then
  uv run python -m f1bets.modeling.train_lightgbm --target dnf "${LGBM_EXTRA[@]}"
fi

uv run python -m f1bets.modeling.train_ranking
echo "→ train_race_models.sh terminé."
