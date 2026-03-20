# betlane

Application mobile React Native pour suivre les courses de Formule 1 en temps réel, consulter les statistiques des équipes et des pilotes, et accéder aux classements.

## 📋 Table des matières

- [Présentation](#présentation)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Démarrage](#démarrage)
- [Structure du projet](#structure-du-projet)
- [Fonctionnalités](#fonctionnalités)
- [Technologies utilisées](#technologies-utilisées)
- [Scripts disponibles](#scripts-disponibles)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Développement](#développement)

## 🏎️ Présentation

betlane est une application mobile développée avec React Native et Expo qui permet aux fans de Formule 1 de :

- Suivre les courses en temps réel avec des informations de statut (green flag, yellow flag, red flag, etc.)
- Consulter les classements live pendant les courses
- Explorer les équipes et leurs statistiques détaillées
- Accéder aux statistiques des pilotes et des équipes
- Naviguer entre différentes courses et sessions

## 📱 Prérequis

### Système

- **Node.js** : version minimale 18.0.0 (recommandé : version 20+)
- **npm** ou **yarn** pour la gestion des dépendances

### Pour le développement iOS (macOS uniquement)

- Xcode (dernière version)
- CocoaPods
- Simulateur iOS

### Pour le développement Android

- Android Studio
- Android SDK
- Émulateur Android ou appareil physique avec le mode développeur activé

### Outils recommandés

- Visual Studio Code avec extensions React Native/Expo
- Expo Go (application mobile pour tester sur appareil physique)

## 🚀 Installation

1. **Cloner le repository**

```bash
git clone <repository-url>
cd Mobile
```

2. **Installer les dépendances**

```bash
npm install
```

3. **Installer les dépendances natives (si nécessaire)**

```bash
npx expo install
```

## ▶️ Démarrage

### Mode développement

Démarrer le serveur de développement Expo :

```bash
npm start
```

ou

```bash
npx expo start
```

### Lancer sur iOS (macOS uniquement)

```bash
npm run ios
```

ou depuis l'interface Expo CLI, appuyer sur `i`

### Lancer sur Android

```bash
npm run android
```

ou depuis l'interface Expo CLI, appuyer sur `a`

### Lancer sur le web

```bash
npm run web
```

ou depuis l'interface Expo CLI, appuyer sur `w`

### Tester sur appareil physique

1. Installer l'application **Expo Go** depuis l'App Store (iOS) ou Google Play (Android)
2. Scanner le QR code affiché dans le terminal ou l'interface Expo
3. L'application se chargera automatiquement sur votre appareil

## 📁 Structure du projet

```
Mobile/
├── assets/                  # Ressources statiques (images, fonts, SVG)
│   ├── fonts/              # Polices Inter
│   ├── logo/               # Logos des équipes F1
│   └── ...
├── components/             # Composants partagés à la racine
├── scripts/                # Scripts utilitaires
│   └── validate-svgs.js   # Validation des fichiers SVG
├── src/
│   ├── components/         # Composants UI réutilisables
│   │   ├── BottomNavigation.tsx
│   │   ├── Header.tsx
│   │   ├── LiveLeaderboard.tsx
│   │   ├── RaceDropdown.tsx
│   │   ├── RaceInfoCard.tsx
│   │   ├── RaceStatusCard.tsx
│   │   ├── TeamCard.tsx
│   │   └── ...
│   ├── screens/           # Écrans de l'application
│   │   ├── LoadingScreen.tsx
│   │   ├── RaceScreen.tsx
│   │   ├── TeamsScreen.tsx
│   │   ├── TeamDetailScreen.tsx
│   │   ├── LeaderboardScreen.tsx
│   │   ├── StatsScreen.tsx
│   │   └── ProfileScreen.tsx
│   ├── services/          # Services de données
│   │   └── f1DataService.ts
│   ├── hooks/            # Hooks React personnalisés
│   │   └── useLiveRaceData.ts
│   ├── types/            # Définitions TypeScript
│   │   └── index.ts
│   ├── data/             # Données mock
│   │   └── mockData.ts
│   └── App.tsx           # Composant principal
├── app.json              # Configuration Expo
├── babel.config.js       # Configuration Babel
├── metro.config.js       # Configuration Metro bundler
├── tsconfig.json         # Configuration TypeScript
├── package.json          # Dépendances et scripts
├── index.js              # Point d'entrée
├── GlobalStyles.ts       # Styles globaux
└── svg.d.ts              # Types TypeScript pour SVG
```

## ✨ Fonctionnalités

### Écran Course (Race)

- Affichage des informations de la course en cours
- Statut en temps réel (drapeaux verts, jaunes, rouges, SC, VSC, drapeau à damier)
- Classement live mis à jour automatiquement
- Sélection de différentes courses via un dropdown
- Informations détaillées sur la session actuelle

### Écran Équipes (Teams)

- Liste de toutes les équipes de Formule 1
- Cartes d'équipe avec logos et informations
- Navigation vers les détails d'une équipe

### Écran Détails d'Équipe (Team Detail)

- Informations complètes sur une équipe
- Statistiques de l'équipe
- Liste des pilotes
- Historique des performances

### Écran Classement (Leaderboard)

- Classement des pilotes
- Classement constructeurs
- Statistiques par course

### Écran Statistiques (Stats)

- Statistiques globales
- Analyses détaillées
- Données historiques

### Écran Profil (Profile)

- Informations utilisateur
- Préférences

## 🛠️ Technologies utilisées

### Framework et bibliothèques principales

- **React Native** 0.81.5 - Framework mobile cross-platform
- **Expo** 54.0.20 - SDK et outils pour React Native
- **React** 19.1.0 - Bibliothèque UI
- **TypeScript** 5.3.0 - Typage statique

### Navigation

- **@react-navigation/native** - Navigation principale
- **@react-navigation/bottom-tabs** - Navigation par onglets
- **@react-navigation/native-stack** - Navigation par pile
- **@react-navigation/material-top-tabs** - Onglets matériels

### UI et animations

- **react-native-reanimated** - Animations performantes
- **react-native-gesture-handler** - Gestion des gestes
- **react-native-svg** - Support SVG
- **lucide-react-native** - Icônes
- **@expo/vector-icons** - Bibliothèque d'icônes Expo
- **react-native-draggable-flatlist** - Listes déplaçables

### Utilitaires

- **expo-font** - Chargement de polices personnalisées
- **expo-image** - Optimisation d'images
- **react-native-safe-area-context** - Gestion des safe areas

## 📜 Scripts disponibles

| Script             | Description                                    |
| ------------------ | ---------------------------------------------- |
| `npm start`        | Démarre le serveur de développement Expo       |
| `npm run ios`      | Lance l'application sur iOS simulator          |
| `npm run android`  | Lance l'application sur Android emulator       |
| `npm run web`      | Lance l'application dans le navigateur         |
| `npm run prestart` | Validation automatique des SVG avant démarrage |

## 🏗️ Architecture

### Navigation

L'application utilise une architecture de navigation hybride :

- **Navigation par onglets (Tabs)** : Pour les écrans principaux (Race, Teams, Stats, Profile)
- **Navigation par pile (Stack)** : Pour les détails et écrans secondaires

### Gestion des données

- **f1DataService** : Service centralisé pour récupérer les données F1
- **useLiveRaceData** : Hook personnalisé pour les données de course en temps réel
- **Mock data** : Données de test disponibles dans `src/data/mockData.ts`

### Styles

- **GlobalStyles.ts** : Styles globaux partagés avec constantes de couleurs, polices et tailles
- StyleSheet de React Native pour les styles composant

### Types

Toutes les définitions TypeScript sont centralisées dans `src/types/index.ts` :

- `TabParamList` : Types pour la navigation par onglets
- `RootStackParamList` : Types pour la navigation par pile

## ⚙️ Configuration

### Émulateur de course en direct

Pour tester le direct sans vraie course :

1. **Lancer l'émulateur** (dans un terminal) :
   ```bash
   npm run emulator
   ```
   Le serveur écoute sur `http://localhost:3999`.

2. **Panneau de contrôle** : ouvre `http://localhost:3999/` dans ton navigateur pour :
   - **Changer les drapeaux** : vert, jaune, rouge, VSC, Safety Car, damier
   - **Simuler des dépassements** : choisis le pilote qui dépasse et celui qui est dépassé
   - **Modifier le tour actuel** : entre 1 et 71

3. **Configurer l'app** : créer un fichier `.env` à la racine de `Mobile/` :
   ```
   EXPO_PUBLIC_RACE_EMULATOR_URL=http://localhost:3999
   ```
   Sur appareil physique, remplacer par l'IP de ton PC (ex : `http://192.168.1.x:3999`).

4. **Une course "Test Direct (Émulateur)"** apparaît en tête du calendrier. Sélectionne-la pour voir les données simulées (classement, drapeaux, dépassements).

### Expo (`app.json`)

- Nom de l'application : `betlane`
- Orientation : Portrait uniquement
- Support iOS et Android configuré
- Splash screen personnalisé
- Icônes adaptatives configurées

### TypeScript (`tsconfig.json`)

Configuration optimisée pour React Native avec support strict et résolution de modules.

### Metro (`metro.config.js`)

Configuration du bundler Metro avec support pour les SVG via `react-native-svg-transformer`.

### Babel (`babel.config.js`)

Configuration Babel avec plugins pour Expo et React Native Reanimated.

## 🔧 Développement

### Validation des SVG

Un script de validation s'exécute automatiquement avant le démarrage (`prestart`) pour vérifier l'intégrité des fichiers SVG.

### Polices

Les polices Inter sont chargées via Expo Font :

- Inter-Light
- Inter-Regular
- Inter-SemiBold
- Inter-Bold

### Assets

- Images optimisées pour différentes résolutions (@3x)
- Logos des équipes F1
- Icônes et illustrations SVG
- Splash screen et icônes d'application

### Bonnes pratiques

- Composants fonctionnels avec hooks React
- Typage strict TypeScript
- Séparation des préoccupations (screens, components, services)
- Code modulaire et réutilisable

## 📝 Notes importantes

- L'application nécessite une version de Node.js minimale 18.0.0
- Pour iOS, le développement n'est possible que sur macOS
- Assurez-vous d'avoir installé les dépendances natives si nécessaire
- Les données sont actuellement mockées ; l'intégration avec une API réelle peut être ajoutée

## 🤝 Contribution

Ce projet fait partie d'un projet académique. Pour toute contribution, veuillez suivre les conventions de code et créer des pull requests avec des descriptions claires.

## 📄 License

[À compléter selon les besoins du projet]

---

Développé avec ❤️ pour les fans de Formule 1
