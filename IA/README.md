# IA

Outils de **prédictions et ML** F1. Le package Python est dans **`f1bets/`** — toujours travailler depuis ce dossier pour les commandes.

```bash
cd IA/f1bets
./scripts/setup.sh              # venv + deps + Postgres local du package (port 5434) + migrate
source .venv/bin/activate
uvicorn f1bets.api.main:app --reload --host 127.0.0.1 --port 8000
```

Fetch saison (Jolpica), Docker image API, différences avec le Postgres du monorepo : **[f1bets/README.md](f1bets/README.md)**.
