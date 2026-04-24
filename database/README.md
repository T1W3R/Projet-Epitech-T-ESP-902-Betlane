# Schéma PostgreSQL

## Contenu

- **`init.sql`** : schéma initial. Il est monté dans l’image Postgres au premier démarrage : voir [docker-compose.yml](../docker-compose.yml) (`docker-entrypoint-initdb.d`), utilisé par `docker compose up`.
- **`migrations/*.sql`** : scripts incrémentaux. Ils ne sont **pas** exécutés automatiquement par Docker : à lancer manuellement sur une base existante, **dans l’ordre numérique** (`001`, puis `002`, etc.). Chaque fichier rappelle la commande en en-tête, par exemple :
  ```bash
  psql -U f1mates -d f1mates -h localhost -p 5433 -f database/migrations/001_add_save_team_ranking.sql
  ```
  Adaptez hôte, port et utilisateur selon votre installation.

## En pratique

- **Nouveau volume Docker** : `init.sql` suffit en général pour la création initiale ; enchaînez les migrations si le schéma de référence en dépend.
- **Base déjà en production / déjà initialisée** : appliquer seulement les migrations manquantes, dans l’ordre.

Pour la connexion utilisée par l’API, voir [backend/README.md](../backend/README.md).
