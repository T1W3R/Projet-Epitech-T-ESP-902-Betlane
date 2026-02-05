# Guide: Features Utilisées pour les Prédictions

## Vue d'ensemble

Le système de prédiction F1Bets utilise des features avancées basées sur l'historique complet et les performances récentes.

## Features Principales

### 1. Position de qualification (qual_pos)

- Position en qualification
- Critère majeur pour le départ

### 2. Position sur grille (grid)

- Position de départ réelle
- Inclut les pénalités

### 3. Formes récentes des pilotes

#### driver_form_3

- Moyenne de points sur les **3 dernières courses**
- Indicateur de forme immédiate

#### driver_form_5

- Moyenne de points sur les **5 dernières courses**
- Tendance à plus long terme

### 4. Formes des écuries

#### team_form_3 / team_form_5

- Forme moyenne de l'écurie
- Reflète la compétitivité globale

### 5. Performance sur le circuit

#### circuit_perf_driver

- Historique du pilote sur ce circuit précis
- Inclut les positions moyennes passées

### 6. Conditions météo

#### weather_risk

- Encodage des conditions météorologiques
- Pluie = risque accru de retrait

### 7. Delta qualification

#### qual_delta

- Différence entre quali et grille
- Pénalités ou déclassements

## ✨ Nouvelles Features (Course Précédente)

### 8. Momentum dernière course

#### momentum_last_race

- Score basé sur la dernière course:
  - Podium: +1.0
  - Top 10: +0.5
- Indicateur de confiance

#### last_points

- Points marqués dans la dernière course
- Indicateur direct de performance

#### grid_progress

- Progression depuis la grille (grid - position)
- Valeur positive = progression

## Comment ça marche pour le GP Brésil 2025?

1. **Historique jusqu'en 2024**: Toutes les données disponibles
2. **Course précédente**: Résultats du GP d'avant (Round 20)
3. **Forme récente**: Moyennes 3 et 5 courses
4. **Circuit**: Historique sur Interlagos
5. **Qualification**: Positions que vous fournissez

## Exemple

Pour Hamilton (driver_id: 1):

```python
{
  "qual_pos": 2,              # Position quali
  "driver_form_3": 15.0,      # 15 pts en moy sur 3 courses
  "driver_form_5": 12.0,      # 12 pts en moy sur 5 courses
  "momentum_last_race": 1.0,  # Podium dernière course
  "last_points": 18,          # 18 pts marqués
  "circuit_perf_driver": 0.8  # Bon historique Brésil
}
```

Ces données sont combinées par le modèle LightGBM pour produire une probabilité.

## Pourquoi ces features?

- **Formes récentes**: Capturent la dynamique actuelle
- **Dernière course**: Confiance immédiate du pilote
- **Circuit**: Certains pilotes excellent sur certains tracés
- **Météo**: Facteur majeur en F1
- **Qualification**: Base de toute prédiction
