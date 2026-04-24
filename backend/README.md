# Backend F1 Mates

API HTTP **Express** en **TypeScript** (`tsx` en dev, build vers `dist/`), connectée à PostgreSQL via `pg`.

## Prérequis

- Node.js 20+ (recommandé)
- Base PostgreSQL : voir [database/README.md](../database/README.md)

## Installation

```bash
cd backend
npm install
```

## Variables d’environnement

| Variable                              | Rôle (exemples locaux)                                                 |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `DB_HOST`                             | `localhost` ou `postgres` (Docker)                                     |
| `DB_PORT`                             | `5433` côté hôte si mappé depuis Docker, `5432` dans le réseau compose |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | Identifiants PostgreSQL                                                |
| `JWT_SECRET`                          | Signature des JWT                                                      |

Référence : `src/app/models/db.ts` (défaut de port `5433` côté client si non défini).

## Commandes

| Script          | Action                    |
| --------------- | ------------------------- |
| `npm run dev`   | `tsx watch src/server.ts` |
| `npm run build` | Compilation TypeScript    |
| `npm start`     | `node dist/server.js`     |
| `npm test`      | Tests (modules betting)   |

Avec Docker à la racine : `docker compose up` — backend sur **http://localhost:3001** (voir [README racine](../README.md)). Swagger : `/api-docs`.

## Champs `extras` (résultats de course / Betlane)

Lors d’un enregistrement de résultat de course (corps de requête côté API, fusion dans `race_results.extras`), remplir les clés utiles pour la liquidation des paris Betlane (`settleBetlaneBets`).

| Clé                      | Type       | Usage                                                |
| ------------------------ | ---------- | ---------------------------------------------------- |
| `fastest_lap_driver_id`  | `string`   | Auteur du meilleur tour (`fastest_lap`)              |
| `dnf_count`              | `number`   | Nombre d’abandons (`number_of_dnfs_*`)               |
| `dnf_ordered_driver_ids` | `string[]` | Ordre des DNF (index `0` = premier DNF, `first_dnf`) |
| `first_crash_driver_id`  | `string`   | Premier crash retenu (`first_crash`)                 |
| `safety_car`             | `boolean`  | Au moins une période SC (`safety_car_yes_no`)        |
| `virtual_safety_car`     | `boolean`  | VSC (`virtual_safety_car`)                           |
| `full_classification`    | `string[]` | Classement complet si `top10_ids` ne suffit pas      |

Autres champs optionnels : type `RaceExtras` dans `backend/src/betting/types.ts`.

**Exemple de corps** (champs utiles) :

```json
{
  "race_id": "2026_5",
  "stage": "race",
  "winner_id": "VER",
  "top10_ids": ["VER", "HAM", "LEC"],
  "extras": {
    "fastest_lap_driver_id": "LEC",
    "dnf_count": 3,
    "dnf_ordered_driver_ids": ["TSU", "ALB", "ZHO"],
    "first_crash_driver_id": "TSU",
    "safety_car": true
  }
}
```

Sans ces métadonnées quand le marché en a besoin, le settlement ne peut pas valider correctement le pari.

**Implémentation** (repères code) : `postRaceResult` dans `prediction.controller.ts`, `saveRaceResult` dans `prediction.service.ts`.
