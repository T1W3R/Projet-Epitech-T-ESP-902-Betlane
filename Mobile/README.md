# betlane

Application mobile **React Native (Expo)** pour suivre la Formule 1 : direct, classements, équipes, stats.

## Prérequis

- **Node.js** 18+ (recommandé : 20+)
- **npm** ou **yarn**
- iOS : Xcode, simulateur (macOS)
- Android : Android Studio + SDK, ou appareil en mode développeur
- Optionnel : **Expo Go** sur téléphone pour scanner le QR code

## Installation

```bash
cd Mobile
npm install
npx expo install
```

## Démarrage

| Commande                       | Action                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `npm start` / `npx expo start` | Serveur de dev Expo                                                               |
| `npm run ios`                  | Simulateur iOS                                                                    |
| `npm run android`              | Émulateur / appareil Android                                                      |
| `npm run web`                  | Navigateur                                                                        |
| `npm run emulator`             | Émulateur de course live — panneau [http://localhost:3999](http://localhost:3999) |

Fichier **`.env`** à la racine de `Mobile/` pour le direct simulé : `EXPO_PUBLIC_RACE_EMULATOR_URL` (`http://localhost:3999` en local, ou `http://<IP-LAN-de-ton-PC>:3999` sur appareil physique). Une course « Test Direct (Émulateur) » apparaît en tête du calendrier.

## Structure (aperçu)

```text
Mobile/
├── src/
│   ├── screens/
│   ├── components/
│   ├── services/       # ex. f1DataService
│   ├── hooks/          # ex. useLiveRaceData
│   ├── data/           # mocks
│   └── types/          # TabParamList, RootStackParamList, …
├── assets/
├── app.json, metro.config.js, babel.config.js, tsconfig.json
└── package.json
```

## Architecture

- **Navigation** : onglets (course, équipes, stats, profil) ; pile (stack) pour les écrans de détail.
- **Données** : `src/services/f1DataService.ts`, hook `useLiveRaceData` pour le live, `src/data/mockData.ts` pour les jeux de test.
- **Styles** : `GlobalStyles.ts` + `StyleSheet` par composant.
- **Outils** : Metro (`metro.config.js`, SVG via `react-native-svg-transformer`), Babel (Expo, Reanimated), polices Inter via Expo Font. Avant le démarrage, `prestart` valide les SVG.

## Configuration

- **app.json** : nom `betlane`, splash, icônes, orientation portrait.
- **tsconfig.json** : typage strict.
- Variables **Expo publiques** : préfixe `EXPO_PUBLIC_*`.

## Développement

Composants fonctionnels, TypeScript strict, séparation screens / components / services.

Projet académique ; certaines données peuvent rester mockées — l’intégration API réelle est évolutive.
