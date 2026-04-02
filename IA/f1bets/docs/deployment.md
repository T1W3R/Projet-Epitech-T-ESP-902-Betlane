# Déploiement production (API de prédiction)

Ce document décrit ce qui est **réellement chargé** par l’API FastAPI au démarrage, les variables d’environnement, l’image Docker et comment vérifier / rafraîchir les données.

## Chemins et variables d’environnement

| Variable            | Défaut (relatif au package) | Rôle                                        |
| ------------------- | --------------------------- | ------------------------------------------- |
| `F1BETS_DATA_DIR`   | `<project>/data`            | Répertoire `raw/`, `interim/`, `processed/` |
| `F1BETS_MODELS_DIR` | `<project>/models`          | Baselines, `advanced/`, `regression/`, etc. |

Les constantes Python sont définies dans `f1bets.config` (`PROCESSED_DIR`, `ADVANCED_DIR`, `REGRESSION_DIR`).

## Artefacts obligatoires pour `/predict` et `/predict/future`

L’API charge les classifieurs dans cet **ordre de priorité** (premier fichier trouvé et chargeable) :

| Cible  | Chemin 1 (prioritaire)                             | Chemin 2 (repli)                              |
| ------ | -------------------------------------------------- | --------------------------------------------- |
| Podium | `models/advanced/podium/stacking/stack_cal.joblib` | `models/advanced/podium/lgbm/lgbm_cal.joblib` |
| Top 10 | `models/advanced/top10/stacking/stack_cal.joblib`  | `models/advanced/top10/lgbm/lgbm_cal.joblib`  |
| DNF    | `models/advanced/dnf/stacking/stack_cal.joblib`    | `models/advanced/dnf/lgbm/lgbm_cal.joblib`    |

Sans **podium** et **top10**, les routes de prédiction principales répondent **503** (« Modèles non disponibles »).

Données tabulaires : **`data/processed/train.parquet`**. Sans ce fichier, `train_df` est absent et les routes qui en dépendent répondent **503** (« Données de train non chargées »).

## Vérification avant déploiement

```bash
cd IA/f1bets   # ou racine du package selon votre layout
export PYTHONPATH=src
python3 scripts/verify_prod_models.py
```

Le script vérifie la présence des `.joblib` podium/top10 (et dnf en avertissement), affiche taille et date de modification UTC, et quitte avec un code non nul si podium ou top10 manquent.

## Image Docker

Le [`Dockerfile`](../Dockerfile) copie `data/` et `models/` dans l’image. Pour pointer vers d’autres volumes en runtime :

```bash
docker run -e F1BETS_DATA_DIR=/data -e F1BETS_MODELS_DIR=/models -v ...
```

## Rafraîchir `train.parquet` quand la saison avance

Les features « futur » (`build_future_features`) s’appuient sur l’historique dans `train.parquet`. Après de nouveaux résultats :

```bash
pip install -e ".[fetch]"
python -m f1bets fetch --season <ANNÉE> --through train
```

Cela enchaîne `clean` → `enrich` → `features` et régénère `data/processed/train.parquet`. **Ré-entraîner** ensuite les modèles (`train_lightgbm`, stacking, etc.) avant de redéployer les nouveaux `.joblib`.

Raccourci shell : `./scripts/regenerate_processed_train.sh <saison>`.

## Santé de l’API

- `GET /health` : processus vivant (léger).
- `GET /health/ready` : indique si **train.parquet** + modèles **podium** et **top10** sont chargés ; **503** si l’API ne peut pas servir ces prédictions (adapté à une sonde Kubernetes `readinessProbe`).

Les logs au démarrage résument les chemins chargés et les métadonnées (fichier, taille, `mtime` UTC).

## Évaluation qualité sur l’historique

Les exports JSON de démo ne remplacent pas une mesure sur données réelles. Utiliser le backtest intégré :

```bash
python -m f1bets.modeling.backtest --out models/backtest/backtest_by_race.csv
```

Options utiles : `--season-min`, `--season-max`, `--walk-forward` (évaluation sans fuite temporelle, plus lente). Voir le module `f1bets.modeling.backtest` pour le détail des métriques (Brier, log loss, Spearman).

Raccourci : `./scripts/run_backtest.sh`.
