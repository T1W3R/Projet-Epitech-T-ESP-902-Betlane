# Tests — F1 Mates

Ce dossier contient tous les tests automatisés du projet, organisés en deux parties : **backend** et **mobile**.

---

## Lancer les tests

Une seule commande depuis la racine du projet :

```bash
bash test.sh
```

Elle installe les dépendances si nécessaire, lance les deux suites et affiche un résumé coloré.

---

## Structure

```
tests/
├── backend/
│   ├── betting/
│   │   ├── scoring.test.ts        — calcul des points (isCorrect, scoreSingleBet…)
│   │   ├── settlement.test.ts     — règlement des paris après une course
│   │   └── validateSlip.test.ts   — validation d'un slip avant enregistrement
│   ├── helpers/
│   │   └── auth.middleware.test.ts — middleware JWT (token valide, expiré, absent…)
│   └── services/
│       ├── auth.service.test.ts   — inscription / connexion utilisateur
│       └── betlane.service.test.ts — soumission d'un slip complet
└── mobile/
    ├── hooks/
    │   ├── useBetting.test.ts         — chargement des marchés et sélections
    │   ├── useF1SeasonData.test.ts    — utilitaires calendrier F1 (GP terminé, live…)
    │   └── usePredictionSync.test.ts  — sync de la prédiction avec la DB
    ├── services/
    │   └── predictionService.test.ts  — sauvegarde et lecture des prédictions
    ├── utils/
    │   ├── persistence.test.ts    — stockage local (AsyncStorage)
    │   └── responsive.test.ts     — mise à l'échelle des tailles d'écran
    └── validation/
        └── authSchemas.test.ts    — schémas Zod (email, mot de passe, confirmation…)
```

---

## Backend

**Technologie** : Node.js natif (`node:test`) + TypeScript via `tsx`.  
Aucune base de données réelle n'est utilisée : les appels PostgreSQL sont remplacés par des objets simulés.

| Fichier | Ce qui est testé |
|---|---|
| `scoring.test.ts` | Chaque type de pari (top 3, meilleur tour, safety car…) et les modificateurs (joker, all-in, safe-bet) |
| `settlement.test.ts` | Règlement des paris après une course : attribution des points, gestion des erreurs et rollback |
| `validateSlip.test.ts` | Validation d'un slip : type de pari valide, prédiction correcte, règles joker/all-in/safe-bet |
| `auth.middleware.test.ts` | Vérification du token JWT : header absent, token expiré, mauvais secret, token valide |
| `auth.service.test.ts` | Inscription (hash du mot de passe, génération du token) et connexion (vérification du mot de passe) |
| `betlane.service.test.ts` | Soumission d'un slip complet : paramètres obligatoires, stages, un seul joker par slip |

---

## Mobile

**Technologie** : Jest + `jest-expo` + React Testing Library.  
Les appels réseau et le stockage sont mockés pour que les tests restent rapides et isolés.

| Fichier | Ce qui est testé |
|---|---|
| `authSchemas.test.ts` | Validation des formulaires : email invalide, mot de passe trop court, confirmation incorrecte |
| `responsive.test.ts` | Fonctions de mise à l'échelle (`scaleW`, `scaleH`, `scaleFont`) selon la résolution de l'écran |
| `persistence.test.ts` | Sauvegarde et lecture des données live dans AsyncStorage, gestion des erreurs |
| `useBetting.test.ts` | État du hook : chargement initial, données reçues, erreur réseau, refresh |
| `useF1SeasonData.test.ts` | Utilitaires calendrier : GP terminé, course en direct, prochain stage, paris autorisés |
| `predictionService.test.ts` | Sauvegarde et lecture des prédictions utilisateur et équipe via l'API |
| `usePredictionSync.test.ts` | Chargement de la prédiction au montage, mise à jour des pilotes classés, persistance |

---

## Pipeline CI

Les tests sont intégrés dans `.gitlab-ci.yml` et s'exécutent automatiquement à chaque push.

- **`backend:test`** — découverte automatique des fichiers `*.test.ts` dans `tests/backend/`
- **`mobile:test`** — lancement de Jest depuis le dossier `Mobile/`
