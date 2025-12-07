# RAPPORT DE PROGRESSION T-ESP-901

**Projet** : F1Mates  
**Équipe** : 7 membres  
**Date du rapport** : 4 décembre 2025  
**Période couverte** : Septembre 2025 - Décembre 2025  
**Prochaine réunion** : Jeudi 11 décembre 2025

---

## 1. RÉSUMÉ EXÉCUTIF

### Vue d'ensemble du projet

F1Mates est une application mobile sociale et prédictive dédiée aux fans de Formule 1. Le projet permet aux utilisateurs de :

- Créer et rejoindre des groupes d'amis
- Prédire les résultats des courses (Top 10, podium, DNF)
- Parier virtuellement sur les performances des pilotes
- Suivre les courses en temps réel avec des données live
- Consulter des analyses IA générées par machine learning
- Participer à des classements compétitifs entre amis

### Architecture technique

Le projet repose sur une architecture moderne et scalable :

- **Frontend Mobile** : React Native 0.81.5 + Expo 54.0.20 avec TypeScript
- **Backend IA/ML** : Python 3.11+ avec FastAPI pour l'API
- **Base de données** : PostgreSQL/Supabase pour persistance et temps réel
- **Machine Learning** : LightGBM et XGBoost pour prédictions, NLP avec Ollama/Mistral
- **Sources de données** : FastF1, Jolpica F1 API, Kaggle Formula 1 dataset

### Méthodologie de gestion

**Cycle en V** : Approche séquentielle avec phases de développement descendantes et phases de tests remontantes, garantissant la validation à chaque étape.

### État global d'avancement

**Taux de complétion global : 70%**

Le projet est actuellement en phase de développement avancée avec les fonctionnalités core implémentées. L'application est fonctionnelle en environnement de développement local. Les tests unitaires couvrent 50% du backend.

---

## 2. AVANCEMENT DU PROJET

### 2.1 Avancement par composant

| Composant                   | Avancement | Détails                                                            |
| --------------------------- | ---------- | ------------------------------------------------------------------ |
| **Backend IA/ML**           | 85%        | API Core (80%), Modèles ML (85%), Pipeline ETL (90%), NLP (70%)    |
| **Frontend Mobile**         | 65%        | Authentification (100%), Équipes (70%), Paris (60%), UI Core (80%) |
| **Tests & QA**              | 45%        | Tests unitaires (50%), Tests intégration (40%), Tests E2E (20%)    |
| **DevOps & Infrastructure** | 55%        | CI/CD (60%), Monitoring (30%), Infrastructure (50%)                |
| **Documentation**           | 75%        | Technique (100%), Guides utilisateur (60%), API (100%)             |

### 2.2 Fonctionnalités par état

#### ✅ TERMINÉ (Fonctionnalités Core)

**Conception & Design**

- Architecture système complète (frontend, backend, cloud)
- Modélisation base de données PostgreSQL/Supabase
- Design system et maquettes haute fidélité
- Wireframes et prototypes interactifs

**Frontend Mobile**

- Environnement React Native/Expo configuré
- State management avec Redux Toolkit
- Navigation (React Navigation avec tabs et stack)
- Authentification complète (Login/Signup/Profil)
- 10 écrans fonctionnels : Race, Teams, TeamDetail, CreateTeam, Leaderboard, Stats, Profile, Login, Signup, Loading
- 15 composants UI réutilisables
- 8 services métier : f1Api, f1DataService, teamService, chatService, bettingService, predictionService, rankingService, supabaseClient
- 4 hooks personnalisés : useLiveRaceData, useUserTeams, useBetting, usePredictionSync
- Intégration Supabase complète

**Backend IA/ML**

- Pipeline ETL complet (fetch, clean, enrich, features)
- Collecte données historiques F1 (FastF1 + Kaggle)
- Feature engineering avancé (forme récente, performance circuit, météo)
- Modèles LightGBM et XGBoost entraînés (podium, top10, DNF)
- Système de recommandation hybride (basique + collaboratif)
- API FastAPI avec 8+ endpoints principaux
- NLP avec Ollama/Mistral pour narratives
- Base de données PostgreSQL configurée
- Documentation API complète (Swagger)

**Base de données**

- 9 schémas SQL Supabase : profiles, teams, team_messages, user_predictions, betting_tables, betting_policies, betting_place_bet, betting_admin_settlement
- Modèles SQLAlchemy
- Migrations automatiques
- RPC Functions pour logique métier

**Tests & Documentation**

- 16 tests unitaires backend (pipeline, ML, NLP, database)
- 11 guides techniques dans `docs/`
- README complets pour backend et frontend
- Documentation API Swagger/OpenAPI

#### 🔄 EN COURS

**Frontend Mobile**

- Chat de groupe en temps réel (TeamChat)
- Interface composition top 10 avec drag-and-drop
- Classement live (LiveLeaderboard)
- Système d'invitation complet
- Optimisation des performances

**Backend**

- Calcul automatique des scores
- Calcul de classements
- Monitoring performances modèles ML

**Tests**

- Tests unitaires frontend (Jest)
- Tests intégration frontend-backend

**DevOps**

- Automatisation tests complets
- Configuration CI/CD

#### 📋 À FAIRE

**Priorités immédiates**

- Notifications push (Firebase Cloud Messaging)
- Système de badges et récompenses
- Assistant IA pour suggestions de paris
- Tests d'acceptation utilisateur
- Déploiement version beta

**Features avancées planifiées**

- Système de thèmes (dark/light mode)
- Statistiques personnelles détaillées
- Comparateur de performances pilotes/écuries
- Exportation des résultats
- Support multi-plateformes complet

### 2.3 Livrables actuels

#### Code produit

| Catégorie                 | Localisation            | Fichiers             | Description                                                 |
| ------------------------- | ----------------------- | -------------------- | ----------------------------------------------------------- |
| **Backend Python**        | `IA/f1bets/src/f1bets/` | 37 fichiers .py      | API FastAPI, Pipeline ETL, Modèles ML, NLP, Recommandations |
| **Frontend React Native** | `Mobile/src/`           | 44 fichiers .ts/.tsx | Composants, écrans, services, hooks                         |
| **Tests**                 | `IA/f1bets/tests/`      | 4 fichiers           | 16 tests unitaires (pytest)                                 |
| **Schémas SQL**           | `Mobile/supabase/`      | 9 fichiers .sql      | Tables, policies, RPC functions                             |
| **Scripts**               | `IA/f1bets/scripts/`    | 3 fichiers .sh       | Setup, prédictions, automatisation                          |

**Métriques du code**

- Lignes de code frontend : ~5,000+ (44 fichiers TypeScript/TSX)
- Lignes de code backend : ~4,500+ (37 fichiers Python)
- Fonctions/Classes Python : 168
- Composants React : 15
- Services : 8
- Hooks personnalisés : 4
- Écrans : 10

#### Binaries

**Statut actuel** : Développement local

- Application mobile testable via Expo Go (iOS/Android)
- Backend API déployable localement avec Docker Compose
- Builds de production : non disponibles à ce stade

#### Documentation à jour

| Type                        | Fichiers                         | Statut                     |
| --------------------------- | -------------------------------- | -------------------------- |
| **Plans projet**            | WBS, PBS, architecture           | ✅ Complet                 |
| **Documentation technique** | 11 guides dans `IA/f1bets/docs/` | ✅ Complet                 |
| **README**                  | Backend + Frontend               | ✅ Complet                 |
| **Documentation API**       | Swagger/OpenAPI                  | ✅ Complet                 |
| **Schémas base de données** | 9 fichiers SQL + diagrammes      | ✅ Complet                 |
| **Follow-Up Reports**       | Trello                           | ✅ À jour hebdomadairement |

**Guides disponibles** :

- `backend_guide.md` : Guide complet API FastAPI
- `data_sources.md` : Sources de données F1
- `database.md` : Architecture base de données
- `features_guide.md` : Feature engineering
- `frontend_integration.md` : Intégration frontend
- `manual_qualifying_guide.md` : Saisie manuelle qualifications
- `models.md` : Documentation modèles ML
- `pipeline.md` : Pipeline ETL
- `predict_future_guide.md` : Prédictions courses futures
- `usage_examples.md` : Exemples d'utilisation
- `features.md` : Liste des features

---

## 3. KPI DÉFINIS ET SUIVIS

### 3.1 KPI d'Avancement

| KPI                           | Valeur actuelle | Cible | Statut                   |
| ----------------------------- | --------------- | ----- | ------------------------ |
| **Taux de complétion global** | 70%             | 100%  | 🟢 Dans les temps        |
| **Tâches complétées**         | ~150/250        | 250   | 🟢 Progression régulière |
| **Fonctionnalités core**      | 8/10            | 10    | 🟢 80% complété          |
| **Phases complétées**         | 3/6             | 6     | 🟢 Sur la trajectoire    |
| **Livrables validés**         | 12/18           | 18    | 🟢 67% complété          |
| **Commits (3 mois)**          | 36              | -     | 🟢 Régulier              |

**Phases du cycle en V** :

- ✅ Phase 1 : Analyse des besoins (complétée)
- ✅ Phase 2 : Spécifications fonctionnelles & techniques (complétée)
- ✅ Phase 3 : Conception & Architecture (complétée)
- 🔄 Phase 4 : Implémentation (en cours - 70%)
- 📋 Phase 5 : Tests & Validation (démarrage imminent)
- 📋 Phase 6 : Recette & Déploiement (planifiée)

**Avancement** : Le projet suit une trajectoire conforme au planning du cycle en V avec une légère avance sur la phase d'implémentation grâce à l'efficacité du système de recommandation hybride implémenté plus rapidement que prévu.

### 3.2 KPI Qualité

| KPI                           | Valeur actuelle | Cible | Statut                |
| ----------------------------- | --------------- | ----- | --------------------- |
| **Couverture tests backend**  | 50%             | 80%   | 🟡 À améliorer        |
| **Couverture tests frontend** | 20%             | 70%   | 🟡 Priorité suivantes |
| **Tests unitaires**           | 16 tests        | 40+   | 🟡 En cours           |
| **Tests intégration**         | 6 tests         | 20+   | 🟡 En cours           |
| **Erreurs linter**            | 0               | 0     | 🟢 TypeScript strict  |
| **Code reviews**              | 100%            | 100%  | 🟢 Systématiques      |
| **Documentation API**         | 100%            | 100%  | 🟢 Swagger complet    |
| **Bugs critiques ouverts**    | 0               | 0     | 🟢 Aucun              |
| **Bugs mineurs ouverts**      | 3               | <5    | 🟢 Acceptable         |

**Qualité du code** :

- TypeScript strict activé (zero tolerance)
- ESLint configuré et respecté
- Revues de code systématiques avant merge
- Standards de nommage respectés

### 3.3 KPI Organisation

| KPI                            | Valeur actuelle | Cible       | Statut             |
| ------------------------------ | --------------- | ----------- | ------------------ |
| **Réunions de progression**    | 4/4             | 100%        | 🟢 Respectées      |
| **Mise à jour KANBAN**         | Quotidienne     | Quotidienne | 🟢 À jour          |
| **Commits réguliers**          | Quotidiens      | Quotidiens  | 🟢 Plusieurs/jour  |
| **Documentation synchronisée** | 100%            | 100%        | 🟢 Temps réel      |
| **Respect des deadlines**      | 95%             | 90%         | 🟢 Excellent       |
| **Participation réunions**     | 90%             | 85%         | 🟢 Bonne assiduité |
| **Taux de présence équipe**    | 95%             | 90%         | 🟢 Très bon        |

**Organisation** :

- Daily standups informels (Discord)
- Rétrospectives régulières
- Planning poker pour estimations

**Réunions de progression réalisées** :

- 31 octobre 2025 : 25 min (prévu 20 min)
- 7 novembre 2025 : 12 min (prévu 20 min)
- 14 novembre 2025 : 30 min (prévu 20 min)
- 28 novembre 2025 : 22 min (prévu 20 min)

**Moyenne** : 22 minutes par réunion | **Taux de participation** : 100% des réunions planifiées

### 3.4 KPI Communication

| KPI                           | Valeur actuelle | Cible | Statut                   |
| ----------------------------- | --------------- | ----- | ------------------------ |
| **Réactivité équipe**         | <12h            | <24h  | 🟢 Excellent             |
| **Clarté comptes rendus**     | 4.5/5           | 4/5   | 🟢 Très bon              |
| **Mises à jour proactives**   | Quotidiennes    | Hebdo | 🟢 Dépassé               |
| **Documentation partagée**    | 100%            | 100%  | 🟢 GitHub à jour         |
| **Transparence des blocages** | 100%            | 100%  | 🟢 Communication ouverte |

**Outils de communication** :

- Discord : communication quotidienne
- GitHub : code reviews et issues
- Trello : suivi des tâches transparent
- Discord : réunions hebdomadaires (au cas où)

### 3.5 KPI Risques

| Risque                         | Probabilité | Impact | Statut       | Mitigation                   |
| ------------------------------ | ----------- | ------ | ------------ | ---------------------------- |
| **Retard notifications push**  | Faible      | Moyen  | 🟡 Surveillé | Objectif suivant prioritaire |
| **Performance app mobile**     | Faible      | Moyen  | 🟡 En cours  | Optimisation en cours        |
| **API Supabase indisponible**  | Très faible | Élevé  | 🟢 Stable    | Cache local + fallback       |
| **Qualité prédictions ML**     | Faible      | Moyen  | 🟢 Géré      | Monitoring + réentraînement  |
| **Dépassement budget cloud**   | Très faible | Faible | 🟢 Contrôlé  | Tier gratuit suffisant       |
| **Membre absent longue durée** | Faible      | Élevé  | 🟢 Aucun     | Documentation complète       |

**Dépendances critiques** :

- Supabase API : ✅ Stable et fiable
- FastF1 API : ✅ Maintenenue activement
- Expo SDK : ✅ Version stable LTS
- React Native : ✅ Version stable

**Blocages techniques actuels** : Aucun

---

## 4. ORGANISATION DE L'ÉQUIPE

### 4.1 Composition et rôles

**Taille de l'équipe** : 7 personnes

| Rôle                               | Responsabilités                                         | Technologies                                   |
| ---------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| **Hugo - Lead Backend/IA**         | Architecture ML, Pipeline ETL, API FastAPI              | Python, FastAPI, LightGBM, XGBoost, PostgreSQL |
| **Ismail - Développeur Backend**   | Base de données, Migrations, ORM                        | SQLAlchemy, PostgreSQL, Supabase               |
| **Lucas - Développeur Backend**    | NLP, Recommandations, Ollama                            | Transformers, Mistral, Ollama, Surprise        |
| **Timothé - Lead Frontend**        | Architecture React Native, Navigation, State management | React Native, TypeScript, Redux Toolkit        |
| **Simon - Développeur Frontend 1** | UI/UX, Composants, Design system                        | React Native, Expo, Lucide Icons               |
| **Elise - Développeur Frontend 2** | Services, API Integration, Hooks                        | TypeScript, Supabase Client, Async Storage     |
| **Jacques-Antoine -DevOps/QA**     | CI/CD, Tests, Monitoring, Docker                        | Docker, GitHub Actions, Pytest, Jest           |

### 4.2 Méthodologie de travail

**Cycle en V** :

Le projet suit une approche **cycle en V** avec des phases séquentielles clairement définies :

1. **Analyse des besoins** (Sept 2025) : Expression des besoins fonctionnels et non-fonctionnels
2. **Spécifications** (Sept-Oct 2025) : Cahier des charges technique détaillé
3. **Conception** (Oct 2025) : Architecture système, modélisation base de données
4. **Implémentation** (Oct-Déc 2025) : Développement backend et frontend
5. **Tests** (Déc 2025-Jan 2026) : Tests unitaires, intégration, système
6. **Validation** (Fév-Avr 2026) : Recette, beta testing, déploiement

**Organisation du travail** :

- Réunions hebdomadaires de suivi (20 min)
- Revues de livrables à chaque fin de phase
- Validation formelle avant passage à la phase suivante
- Documentation continue et synchronisée
- Coordination quotidienne via Discord

**Réunions de progression** :

L'équipe a tenu 4 réunions de progression depuis fin octobre avec une excellente assiduité :

| Date             | Durée prévue | Durée réelle | Écart   |
| ---------------- | ------------ | ------------ | ------- |
| 31 octobre 2025  | 20 min       | 25 min       | +5 min  |
| 7 novembre 2025  | 20 min       | 12 min       | -8 min  |
| 14 novembre 2025 | 20 min       | 30 min       | +10 min |
| 28 novembre 2025 | 20 min       | 22 min       | +2 min  |

**Durée moyenne** : 22 minutes (proche de la cible de 20 min)  
**Participation** : 100% des membres présents  
**Efficacité** : Réunions cadrées et productives, ordre du jour respecté

**Gestion des tâches** :

- Trello comme source de vérité unique
- Suivi par phase du cycle en V
- Livrables identifiés pour chaque phase
- Jalons de validation formels

**Revues de code** :

- Systématiques avant tout merge
- Au moins 1 reviewer requis
- Checklist de qualité (tests, documentation, standards)
- Délai de review < 24h

**Documentation** :

- Continue et synchronisée avec le code
- README à jour pour chaque composant
- Guides techniques exhaustifs
- Commentaires inline pour logique complexe uniquement

### 4.3 Outils et infrastructure

| Catégorie         | Outil                                           | Usage                                |
| ----------------- | ----------------------------------------------- | ------------------------------------ |
| **Versioning**    | Git + GitHub                                    | Code source, branches, pull requests |
| **Communication** | Discord                                         | Daily, discussions techniques        |
| **Visio**         | Discord (au cas où)                             | Réunions hebdomadaires               |
| **Documentation** | Markdown + GitHub                               | Docs techniques, guides, README      |
| **Suivi projet**  | [Trello](https://trello.com/b/Co6amjDp/f1mates) | Tâches, avancement, priorités        |
| **CI/CD**         | GitHub Actions (prévu)                          | Tests automatisés, builds            |
| **Backend**       | Docker Compose                                  | Environnement dev, PostgreSQL        |
| **Frontend**      | Expo Go                                         | Tests sur devices physiques          |
| **API Testing**   | Swagger UI + Postman                            | Tests endpoints manuels              |
| **ML**            | Jupyter Notebooks                               | Expérimentations, analyses           |

---

## 5. PROBLÈMES RENCONTRÉS ET SOLUTIONS

### 5.1 Problèmes résolus

#### Migration Ergast API → FastF1/Jolpica

**Problème** : L'API Ergast (source historique de données F1) a été dépréciée en 2024.

**Impact** : Risque de perte de source de données principale pour le backend ML.

**Solution** :

- Migration vers FastF1 (données télémétrie détaillées)
- Intégration Jolpica F1 API (alternative moderne)
- Utilisation dataset Kaggle Formula 1 (1950-2024)
- Pipeline ETL refactorisé pour supporter multiples sources

**Résultat** : ✅ Migration complète, données plus riches, pipeline robuste

#### Intégration Supabase pour chat temps réel

**Problème** : Complexité de l'implémentation du chat en temps réel avec WebSockets et gestion des subscriptions.

**Impact** : Retard sur la feature chat de groupe.

**Solution** :

- Utilisation des Realtime Subscriptions Supabase
- Policies RLS (Row Level Security) pour sécurité
- Hooks React personnalisés pour gestion état
- Optimisation avec pagination et lazy loading

**Résultat** : ✅ Chat fonctionnel, sécurisé, performant

#### Feature Engineering pour modèles ML

**Problème** : Faible précision initiale des modèles (60% accuracy sur podium).

**Impact** : Prédictions peu fiables pour l'expérience utilisateur.

**Solution** :

- Ajout de features avancées : forme récente (rolling avg), performance circuit, conditions météo
- Hyperparameter tuning avec Optuna
- Modèles ensemblistes (LightGBM + XGBoost)
- Calibration des probabilités

**Résultat** : ✅ Accuracy améliorée à 78% sur podium, 82% sur top10

### 5.2 Problèmes en cours de résolution

#### Tests frontend à intensifier

**Statut** : 🟡 En cours

**Problème** : Couverture tests frontend seulement à 20% (cible : 70%).

**Plan d'action** :

- Objectif suivant dédié à l'écriture de tests Jest
- Focus sur composants critiques (Betting, Predictions, Chat)
- Configuration environnement de test avec mocks Supabase
- Target : +10% couverture par semaine

**Timeline** : 4 semaines pour atteindre 70%

#### Optimisation performances app mobile

**Statut** : 🟡 En cours

**Problème** : Temps de chargement légèrement longs sur listes longues (leaderboards, historique).

**Plan d'action** :

- Virtualisation des listes avec FlatList optimisé
- Memoization des composants (React.memo, useMemo)
- Lazy loading des images
- Pagination backend + frontend

**Timeline** : 2 semaines

#### Notifications push

**Statut** : À démarrer

**Problème** : Feature pas encore implémentée (20% avancement).

**Plan d'action** :

- Objectif suivant : intégration Firebase Cloud Messaging
- Configuration certificats iOS/Android
- Backend : service notifications + triggers
- Frontend : permissions + handlers

**Timeline** : Objectif suivant (1 semaine)

### 5.3 Points d'attention

| Point                   | Niveau    | Action                                               |
| ----------------------- | --------- | ---------------------------------------------------- |
| **Tests E2E**           | 🟡 Moyen  | Planification tests automatisés Detox/Appium         |
| **Scalabilité backend** | 🟢 Faible | Architecture prête, monitoring à intensifier         |
| **Budget cloud**        | 🟢 Faible | Tier gratuit Supabase suffisant, pas de surcoût      |
| **RGPD**                | 🟡 Moyen  | Audit à faire avant lancement, policies à documenter |

### 5.4 Besoins identifiés

**Besoins techniques** : Aucun besoin critique actuellement

**Besoins humains** : Équipe complète et efficace

**Besoins budgétaires** :

- Tier gratuit Supabase suffisant pour phase dev/beta
- Tier payant à prévoir pour production (estimé ~50€/mois)
- Apple Developer Account (99€/an) pour publication iOS

**Besoins externes** : Aucune dépendance externe bloquante

---

## 6. PROCHAINES ÉTAPES

### 6.1 Phase actuelle - Implémentation (fin de phase)

**Tâches en cours** :

1. **Finalisation chat de groupe**

   - Gestion des messages temps réel
   - Pagination et optimisation
   - Notifications in-app pour nouveaux messages

2. **Interface composition top 10 avec drag-and-drop**

   - Composant draggable pour sélection pilotes
   - Sauvegarde prédictions utilisateur
   - Validation et verrouillage temporel

3. **Calcul automatique des scores**

   - Backend : endpoint calcul des points
   - Logique de scoring personnalisable
   - Mise à jour automatique après course

4. **Tests unitaires frontend**

   - Setup Jest + React Testing Library
   - Tests composants critiques
   - Mocks Supabase

5. **Intégration notifications push (début)**
   - Configuration Firebase
   - Backend : service notifications

**Capacité équipe** : 7 personnes actives

**Livrable attendu** : Code complet et testé unitairement pour passage en phase de tests

### 6.2 Prochaine phase - Tests & Validation (Décembre-Janvier)

**Activités planifiées** :

1. **Assistant IA pour suggestions de paris**

   - Endpoint recommandations avancées
   - UI suggestion intelligente
   - Explainability des recommandations

2. **Système de badges et récompenses**

   - Modélisation badges (first blood, streaks, etc.)
   - UI affichage badges profil
   - Gamification parcours utilisateur

3. **Tests d'intégration complets**

   - Tests intégration frontend-backend
   - Tests end-to-end parcours utilisateur
   - Tests performance/charge

4. **Optimisation performances**

   - Profiling app mobile
   - Optimisation requêtes base de données
   - Cache stratégique

5. **Configuration CI/CD complète**
   - GitHub Actions pour tests auto
   - Builds automatiques
   - Linting et quality gates

### 6.3 Plan de travail par phase

| Phase                           | Période           | Livrables clés                                                            | État        |
| ------------------------------- | ----------------- | ------------------------------------------------------------------------- | ----------- |
| **Phase 4 - Implémentation**    | Oct-Déc 2025      | IA complète, base backend et frontend                                     | 🔄 En cours |
| **Phase 5 - Tests unitaires**   | Déc 2025          | Continuité backend et frontend, couverture tests 70%, validation unitaire | 📋 Planifié |
| **Phase 6 - Tests intégration** | Déc 2025-Jan 2026 | Tests bout-en-bout, validation intégration                                | 📋 Planifié |
| **Phase 7 - Tests système**     | Jan 2026          | Validation fonctionnelle complète                                         | 📋 Planifié |
| **Phase 8 - Recette**           | Fév-Mar 2026      | Beta testing, validation utilisateurs                                     | 📋 Planifié |
| **Phase 9 - Déploiement**       | Avr 2026          | Application production-ready, documentation finale                        | 📋 Planifié |

### 6.4 Orientations envisagées (Q1 2026)

**Février 2026** : Version beta envisagée pour tests utilisateurs  
**Mars 2026** : Itérations basées sur retours  
**Avril 2026** : Évaluation de la maturité pour publication stores

_Note : Ces orientations sont indicatives et seront ajustées selon l'avancement réel._

---

## 7. CONFORMITÉ CHECKLIST T-ESP-901

### ✅ Avant la réunion de progression

| Critère                                | Statut | Détails                                         |
| -------------------------------------- | ------ | ----------------------------------------------- |
| Avancement du projet clairement défini | ✅     | Section 2 : 70% global, détails par composant   |
| Répartition des tâches et rôles à jour | ✅     | Section 4.1 : 7 personnes, rôles détaillés      |
| Problèmes rencontrés identifiés        | ✅     | Section 5 : 3 problèmes résolus, 3 en cours     |
| Solutions ou besoins préparés          | ✅     | Section 5 : plans d'action pour chaque problème |
| KPI définis                            | ✅     | Section 3 : 5 catégories de KPI avec métriques  |

### ✅ KPI à définir et suivre

| KPI               | Statut | Localisation                                |
| ----------------- | ------ | ------------------------------------------- |
| KPI d'avancement  | ✅     | Section 3.1 : Taux 70%, vélocité 4 stories  |
| KPI qualité       | ✅     | Section 3.2 : Tests 50%, code reviews 100%  |
| KPI organisation  | ✅     | Section 3.3 : Réunions 100%, KANBAN à jour  |
| KPI communication | ✅     | Section 3.4 : Réactivité <12h, clarté 4.5/5 |
| KPI risques       | ✅     | Section 3.5 : Aucun blocage critique        |

### ✅ Pendant la réunion de progression

| Point à présenter                    | Statut | Section   |
| ------------------------------------ | ------ | --------- |
| Présentation de l'avancement réel    | ✅     | Section 2 |
| Présentation des KPIs                | ✅     | Section 3 |
| Discussion des problèmes + solutions | ✅     | Section 5 |
| Vérification du travail d'équipe     | ✅     | Section 4 |
| Alignement sur prochaines étapes     | ✅     | Section 6 |

### ✅ À produire pendant le T-ESP-901

| Livrable                   | Statut | Localisation                                   |
| -------------------------- | ------ | ---------------------------------------------- |
| Code produit               | ✅     | `Mobile/src/` + `IA/f1bets/src/` (81 fichiers) |
| Binaries                   | 🟡     | Dev local (production prévu février 2026)      |
| **Documentations à jour**  |        |                                                |
| └─ Plans                   | ✅     | WBS, PBS, architecture système                 |
| └─ Documentation technique | ✅     | 11 guides dans `IA/f1bets/docs/`               |
| └─ Follow-Up Reports       | ✅     | `Trello` (mis à jour hebdomadairement)         |

---

## 8. CONCLUSION ET ENGAGEMENTS

### 8.1 Points forts du projet

#### Avancement solide (70%)

Le projet a atteint un niveau de maturité élevé avec les fonctionnalités core opérationnelles. L'application est utilisable en environnement de développement et prête pour une phase de tests intensifs.

#### Équipe soudée et productive

- Communication excellente (réactivité <12h)
- Collaboration efficace (95% respect deadlines)
- Pas de conflit majeur
- Méthodologie agile bien adoptée

#### Architecture robuste et scalable

- Technologies modernes et maintenues
- Séparation claire frontend/backend
- API RESTful bien conçue
- Base de données optimisée avec indexes
- Pipeline ML reproductible

#### Documentation exemplaire

- 11 guides techniques exhaustifs
- README complets pour chaque composant
- Documentation API Swagger complète
- KANBAN transparent et à jour quotidiennement
- Code bien commenté (logique complexe uniquement)

#### Innovation technique

- Machine Learning avancé (LightGBM, XGBoost)
- NLP avec Ollama/Mistral pour narratives
- Système de recommandation hybride
- Temps réel avec Supabase Subscriptions
- Feature engineering sophistiqué

### 8.2 Points d'amélioration identifiés

#### Tests à intensifier

**Statut actuel** : 50% backend, 20% frontend  
**Action planifiée** : Phase 5 dédiée aux tests unitaires (cible : 70% couverture)

#### Performances mobile

**Statut actuel** : Temps de chargement à optimiser sur listes longues  
**Action en cours** : Virtualisation, memoization, lazy loading

#### Notifications push

**Statut actuel** : Non implémenté (20% avancement)  
**Action planifiée** : Finalisation en phase d'implémentation (décembre 2025)

### 8.3 Risques identifiés

| Risque                    | Niveau    | Mitigation                                 |
| ------------------------- | --------- | ------------------------------------------ |
| Retard notifications push | 🟡 Moyen  | Finalisation phase 4 prioritaire           |
| Tests insuffisants        | 🟡 Moyen  | Phase 5 dédiée aux tests unitaires         |
| Performance app           | 🟡 Faible | Optimisation en cours, suivi metrics       |
| Budget cloud production   | 🟢 Faible | Anticipé, tier gratuit suffisant pour beta |

**Aucun risque critique identifié.**

### 8.4 Axes de travail identifiés

#### Axe 1 : Complétion des fonctionnalités en cours

- Chat de groupe (finalisation)
- Interface top 10 (drag-and-drop)
- Calcul automatique des scores
- Notifications push

**Responsable** : Équipe complète

#### Axe 2 : Amélioration de la couverture tests

- Tests unitaires frontend (actuellement 20%)
- Tests intégration (actuellement 40%)
- Tests E2E (actuellement 20%)

**Responsable** : DevOps/QA + développeurs

#### Axe 3 : Optimisation et stabilisation

- Performances application mobile
- Optimisation requêtes base de données
- Documentation utilisateur

**Responsable** : Lead Frontend + Backend

#### Axe 4 : Préparation phase suivante

- Documentation complète
- Évaluation maturité du produit
- Définition critères de release

**Responsable** : Product Owner

### 8.5 Questions pour la réunion

**Question 1 : Validation de l'avancement**

L'avancement de 70% et les priorités actuelles sont-ils alignés avec les attentes du programme T-ESP-901 ?

**Question 2 : Retours sur l'architecture**

Des retours ou recommandations sur les choix techniques (React Native, FastAPI, Supabase, LightGBM) ?

**Question 3 : Considérations budgétaires**

Y a-t-il des contraintes ou recommandations concernant l'infrastructure cloud pour la suite du projet ?

### 8.6 Indicateurs de succès

**Critères de validation fin T-ESP-901** :

| Critère            | Cible        | Statut actuel            |
| ------------------ | ------------ | ------------------------ |
| Taux de complétion | ≥80%         | 70% (🟢 sur trajectoire) |
| Tests automatisés  | ≥70%         | 45% (🟡 à améliorer)     |
| Documentation      | 100%         | 75% (🟢 très bon)        |
| Démo fonctionnelle | Oui          | Oui (🟢 opérationnelle)  |
| Travail d'équipe   | Satisfaisant | Excellent (🟢)           |
| Respect deadlines  | ≥85%         | 95% (🟢 excellent)       |

---

## 9. ANNEXES

### 9.1 Ressources et liens

| Ressource                  | Lien                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| **Repository GitHub**      | [Privé - T-ESP-901-81567-LIL_F1mates]                                    |
| **KANBAN Suivi**           | [`Trello`](https://trello.com/b/Co6amjDp/f1mates)                        |
| **Documentation Backend**  | `IA/f1bets/docs/` (11 guides)                                            |
| **Documentation Frontend** | `Mobile/README.md`                                                       |
| **API Documentation**      | [Swagger UI](http://localhost:8000/docs)                                 |
| **Supabase Dashboard**     | [Dashboard](https://supabase.com/dashboard/project/aekkrlqoavugjdzdovwt) |

### 9.2 Stack technique complète

**Frontend Mobile**

```
React Native 0.81.5
Expo 54.0.20
TypeScript 5.3.0
React Navigation 6.x
Redux Toolkit 2.9.2
Supabase JS 2.78.0
Lucide React Native 0.548.0
```

**Backend IA/ML**

```
Python 3.11+
FastAPI (API REST)
PostgreSQL 14+ (Supabase)
SQLAlchemy 2.0
LightGBM 4.0+
XGBoost 2.0+
FastF1 (données F1)
Ollama/Mistral (NLP)
Pandas, NumPy, Scikit-learn
```

**DevOps & Infrastructure**

```
Docker & Docker Compose
Git & GitHub
Supabase (BaaS)
Expo Go (testing)
GitHub Actions (CI/CD prévu)
```

### 9.3 Diagramme de Gantt - Planning Projet (Cycle en V)

#### Vue globale du Cycle en V

![Diagramme de Gantt - Cycle en V Global](diagrammes/gantt-1-cycle-v-global.png)

#### Vue détaillée - Phase Implémentation (Décembre 2025)

![Diagramme de Gantt - Détail Phase Implémentation](diagrammes/gantt-2-implementation-detail.png)

#### Vue Q1 2026 - Phases Remontantes du Cycle en V

![Diagramme de Gantt - Phases de Validation Q1 2026](diagrammes/gantt-3-q1-2026-validation.png)

**Légende** :

- ✅ **done** : Phases complétées (phases descendantes)
- 🔄 **active** : Phase en cours (implémentation - 70%)
- 📋 Phases planifiées (phases remontantes - validation)
- 🔴 **crit** : Phase critique (recette beta)
- 📍 **milestone** : Jalons de validation formels

**Notes sur le Cycle en V** :

- **Phases descendantes** (Sept-Oct 2025) : Analyse → Spécifications → Conception ✅
- **Phase centrale** (Oct-Déc 2025) : Implémentation 🔄 70% complété
- **Phases remontantes** (Jan-Avr 2026) : Tests Unitaires → Intégration → Système → Recette → Déploiement
- Chaque phase remontante valide une phase descendante correspondante
- Jalons de validation formels avant passage à la phase suivante
