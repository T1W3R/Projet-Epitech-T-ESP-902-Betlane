"""LGBMRanker (LambdaMART) par GP + sauvegarde pour distributions de positions."""

from __future__ import annotations

import argparse

import numpy as np
import pandas as pd
from joblib import dump
from lightgbm import LGBMRanker

from f1bets.config import PROCESSED_DIR, RANKING_DIR, SPRINT_MODELS_DIR
from f1bets.modeling.common import build_features, get_train_valid_masks
from f1bets.modeling.evaluate import save_metrics_csv
from f1bets.modeling.position_distribution import calibrate_win_temperature
from f1bets.utils.io import read_parquet


def _relevance(df: pd.DataFrame) -> np.ndarray:
    pos = pd.to_numeric(df["position"], errors="coerce").fillna(
        20.0).clip(1, 30)
    return (30.0 - pos.to_numpy()).astype(np.float32)


def _group_sizes_sorted(df: pd.DataFrame) -> np.ndarray:
    return df.groupby(["season", "round"], sort=False).size().to_numpy(dtype=np.int32)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--temperature", type=float, default=2.5)
    parser.add_argument(
        "--session",
        choices=("race", "sprint"),
        default="race",
        help="race : train_race/train.parquet ; sprint : train_sprint.parquet",
    )
    parser.add_argument(
        "--no-final-refit",
        action="store_true",
        help="Sauver le ranker entraîné seulement sur ~70 % des GP (ancien comportement).",
    )
    args = parser.parse_args()

    if args.session == "race":
        pq = PROCESSED_DIR / "train_race.parquet"
        if not pq.exists():
            pq = PROCESSED_DIR / "train.parquet"
    else:
        pq = PROCESSED_DIR / "train_sprint.parquet"

    df = read_parquet(pq).copy()
    df = df.sort_values(["season", "round", "driver_id"]
                        ).reset_index(drop=True)

    train_mask, valid_mask = get_train_valid_masks(df)
    df_tr = df.loc[train_mask].sort_values(
        ["season", "round", "driver_id"]).reset_index(drop=True)
    df_va = df.loc[valid_mask].sort_values(
        ["season", "round", "driver_id"]).reset_index(drop=True)

    X_tr = build_features(df_tr)
    X_va = build_features(df_va)
    y_tr = _relevance(df_tr)
    y_va = _relevance(df_va)

    group_train = _group_sizes_sorted(df_tr)
    group_valid = _group_sizes_sorted(df_va)

    assert int(group_train.sum()) == len(
        X_tr), "Groupes train incohérents avec X"
    assert int(group_valid.sum()) == len(
        X_va), "Groupes valid incohérents avec X"

    n_est = 100 if args.fast else 300
    ranker = LGBMRanker(
        objective="lambdarank",
        metric="ndcg",
        n_estimators=n_est,
        max_depth=6,
        learning_rate=0.05,
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )
    ranker.fit(
        X_tr,
        y_tr,
        group=group_train,
        eval_set=[(X_va, y_va)],
        eval_group=[group_valid],
    )
    pred_va = ranker.predict(X_va)
    ranker_to_save = ranker

    if args.session == "sprint":
        rank_out_dir = SPRINT_MODELS_DIR / "ranking"
        rank_out_dir.mkdir(parents=True, exist_ok=True)
        ranker_path = rank_out_dir / "lgbm_sprint_ranker.joblib"
        metrics_path = SPRINT_MODELS_DIR / "metrics" / "ranking_metrics.csv"
    else:
        RANKING_DIR.mkdir(parents=True, exist_ok=True)
        ranker_path = RANKING_DIR / "lgbm_ranker.joblib"
        metrics_path = RANKING_DIR / "ranking_metrics.csv"

    def _spearman(a: np.ndarray, b: np.ndarray) -> float:
        ra = pd.Series(a).rank().to_numpy()
        rb = pd.Series(b).rank().to_numpy()
        if np.std(ra) < 1e-9 or np.std(rb) < 1e-9:
            return 0.0
        return float(np.corrcoef(ra, rb)[0, 1])

    if not args.no_final_refit:
        df_full = df.sort_values(
            ["season", "round", "driver_id"]).reset_index(drop=True)
        X_full = build_features(df_full)
        y_full = _relevance(df_full)
        group_full = _group_sizes_sorted(df_full)
        assert int(group_full.sum()) == len(X_full), "groupes full incohérents"
        ranker_full = LGBMRanker(
            objective="lambdarank",
            metric="ndcg",
            n_estimators=n_est,
            max_depth=6,
            learning_rate=0.05,
            random_state=42,
            n_jobs=-1,
            verbose=-1,
        )
        ranker_full.fit(X_full, y_full, group=group_full)
        ranker_to_save = ranker_full
        print(
            f"→ Ranker final : entraîné sur {len(X_full)} lignes (tous les GP)."
        )
    else:
        print("Attention : --no-final-refit — ranker = train seul (~70 % des GP).")
    df_va_eval = df_va.copy()
    df_va_eval["_pred"] = pred_va
    spearmans: list[float] = []
    group_scores: list[np.ndarray] = []
    winner_indices: list[int] = []
    for _, g in df_va_eval.groupby(["season", "round"], sort=False):
        if len(g) < 3:
            continue
        r = _spearman(g["_pred"].to_numpy(), _relevance(g))
        if not np.isnan(r):
            spearmans.append(r)
        pos = pd.to_numeric(g["position"], errors="coerce").to_numpy()
        scores = g["_pred"].to_numpy(dtype=float)
        wrow = np.where(pos == 1)[0]
        if len(wrow) == 1 and len(scores) == len(pos):
            group_scores.append(scores)
            winner_indices.append(int(wrow[0]))
    sp_mean = float(np.mean(spearmans)) if spearmans else 0.0
    win_temperature = calibrate_win_temperature(group_scores, winner_indices)
    save_metrics_csv(
        {
            "model": "lgbm_ranker",
            "session": args.session,
            "spearman_val_mean": sp_mean,
            "win_temperature_val": win_temperature,
        },
        metrics_path,
    )
    dump(
        {
            "model": ranker_to_save,
            "temperature": float(args.temperature),
            "win_temperature": float(win_temperature),
        },
        ranker_path,
    )


if __name__ == "__main__":
    main()
