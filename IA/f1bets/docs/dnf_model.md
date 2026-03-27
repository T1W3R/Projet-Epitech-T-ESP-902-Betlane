# Modèle DNF (abandon)

## Implémentation actuelle

Le pipeline utilise un **classifieur binaire calibré** (LightGBM + `CalibratedClassifierCV`, voir `train_lightgbm.py`) sur la cible `target_dnf` dérivée de `dnf_bool` dans les données agrégées par course. La sortie est une **probabilité marginale** par pilote et par GP : elle ne modélise pas le temps jusqu’à l’abandon ni la compétition entre causes d’échec.

## Limites (par rapport à un modèle de survie)

- Pas de **censure** fine (pilote encore en piste à la fin) au sens temps continu : seul l’événement « DNF oui/non » sur la course est utilisé.
- Pas de covariables **tour par tour** (usure, SC, météo dynamique) tant que le dataset reste au niveau « une ligne par pilote et par course ».
- Les probabilités **ne sont pas contraintes** sur une loi jointe entre pilotes (deux DNF sont traités comme des tirages indépendants côté API).

## Pistes d’évolution

Un **modèle de survie discret** (par tour ou par stint) nécessiterait d’enrichir les sources (FastF1, Jolpica, etc.) avec au minimum : tour d’abandon, statut final, et idéalement raison. Tant que ces champs ne sont pas dans `train.parquet`, le classifieur calibré reste le compromis raisonnable pour la **calibration** et le **backtest** au niveau course.
