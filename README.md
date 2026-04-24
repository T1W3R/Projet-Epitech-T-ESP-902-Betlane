# F1 Mates (Betlane)

Monorepo : application mobile F1, API Node.js, schéma PostgreSQL et package Python de prédictions / ML (f1bets).

## Dossiers

| Dossier                  | Rôle                                          | Documentation                              |
| ------------------------ | --------------------------------------------- | ------------------------------------------ |
| [Mobile/](Mobile/)       | App React Native (Expo)                       | [Mobile/README.md](Mobile/README.md)       |
| [backend/](backend/)     | API REST (Express, TypeScript)                | [backend/README.md](backend/README.md)     |
| [database/](database/)   | `init.sql` et migrations SQL                  | [database/README.md](database/README.md)   |
| [IA/f1bets/](IA/f1bets/) | Pipeline données, modèles, API FastAPI Python | [IA/f1bets/README.md](IA/f1bets/README.md) |

Le dossier [IA/](IA/) regroupe l’outillage autour des prédictions ; le code principal est dans `f1bets/`.

## Démarrage rapide (stack complète)

À la racine du dépôt, avec Docker :

```bash
docker compose up --build
```

- PostgreSQL : port **5433** (hôte) vers 5432 dans le conteneur.
- Backend : [http://localhost:3001](http://localhost:3001) (selon [docker-compose.yml](docker-compose.yml)).

### Service IA (f1bets, FastAPI)

Tout se passe dans **`IA/f1bets/`** (pas lancé par le `docker compose` racine, qui ne démarre que Postgres + backend Node).

```bash
cd IA/f1bets
./scripts/setup.sh                    # ou installation manuelle — voir le README du package
source .venv/bin/activate
uvicorn f1bets.api.main:app --reload --host 127.0.0.1 --port 8000
```

Détail (Postgres dédié port **5434**, image Docker API, `python -m f1bets fetch`, etc.) : [IA/f1bets/README.md](IA/f1bets/README.md).

Pour l’app mobile, voir [Mobile/README.md](Mobile/README.md).
