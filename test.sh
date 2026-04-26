#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
PASS=0
FAIL=0

green()  { printf "\033[0;32m%s\033[0m\n" "$*"; }
red()    { printf "\033[0;31m%s\033[0m\n" "$*"; }
bold()   { printf "\033[1m%s\033[0m\n" "$*"; }
dim()    { printf "\033[2m%s\033[0m\n" "$*"; }

run_suite() {
  local name="$1"
  shift
  bold "▶ $name"
  if "$@"; then
    green "  ✓ $name"
    PASS=$((PASS + 1))
  else
    red   "  ✗ $name"
    FAIL=$((FAIL + 1))
  fi
  echo
}

# ─── BACKEND ──────────────────────────────────────────────────────────────────

bold "══════════════════════════════════════"
bold " Backend — installation des dépendances"
bold "══════════════════════════════════════"
(cd "$ROOT/backend" && npm install --silent)
echo

BACKEND_TEST_FILES=$(find "$ROOT/tests/backend" -name "*.test.ts" | sort | tr '\n' ' ')

run_suite "Backend — tous les tests" \
  bash -c "NODE_PATH='$ROOT/backend/node_modules' '$ROOT/backend/node_modules/.bin/tsx' --test $BACKEND_TEST_FILES"

# ─── MOBILE ───────────────────────────────────────────────────────────────────

bold "══════════════════════════════════════"
bold " Mobile — installation des dépendances"
bold "══════════════════════════════════════"
(cd "$ROOT/Mobile" && npm install --silent)
(cd "$ROOT/Mobile" && npm install --no-save --legacy-peer-deps --silent \
  jest@29 jest-expo @testing-library/react-native react-test-renderer@19.1.0 @types/jest)
echo

run_suite "Mobile — Jest (tous les tests)" \
  bash -c "cd '$ROOT/Mobile' && ./node_modules/.bin/jest --watchAll=false --silent"

# ─── RÉSUMÉ ───────────────────────────────────────────────────────────────────

bold "══════════════════════════════════════"
bold " Résumé"
bold "══════════════════════════════════════"
green "  Suites réussies : $PASS"
[ "$FAIL" -gt 0 ] && red "  Suites échouées : $FAIL"

if [ "$FAIL" -gt 0 ]; then
  red "ÉCHEC — $FAIL suite(s) en erreur"
  exit 1
else
  green "SUCCÈS — toutes les suites sont vertes"
  exit 0
fi
