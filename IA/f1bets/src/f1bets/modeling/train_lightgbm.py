import argparse

import numpy as np
import pandas as pd
from joblib import dump
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression

from f1bets.config import ADVANCED_DIR, PROCESSED_DIR, SPRINT_MODELS_DIR
from f1bets.modeling.common import (
    apply_sample_limit,
    build_features,
    get_target,
    get_train_valid_masks,
)
from f1bets.modeling.evaluate import (
    compute_metrics,
    plot_calibration_curve,
    plot_pr_curve,
    plot_roc_curve,
    save_metrics_csv,
)
from f1bets.utils.io import read_parquet


def fit_calibrated_lgbm(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    *,
    fast: bool = False,
    sample_weight: np.ndarray | None = None,
) -> CalibratedClassifierCV:
    """
    LGBM + CalibratedClassifierCV (isotonic), même logique que le CLI d'entraînement podium/top10.

    Régularisation renforcée (subsample, L2, min_child_samples) pour limiter le sur-apprentissage
    sur l'historique tout en restant compatible avec l'inférence existante.
    """
    lgbm_params = {
        "n_estimators": 200 if fast else 500,
        "max_depth": 7,
        "learning_rate": 0.05,
        "class_weight": "balanced",
        "random_state": 42,
        "n_jobs": -1,
        "verbose": -1,
        "subsample": 0.85,
        "colsample_bytree": 0.85,
        "reg_lambda": 1.0,
        "min_child_samples": 40,
    }
    lgbm = LGBMClassifier(**lgbm_params)
    clf_cal = CalibratedClassifierCV(lgbm, method="isotonic", cv=3)
    if sample_weight is not None:
        clf_cal.fit(X_train, y_train, sample_weight=sample_weight)
    else:
        clf_cal.fit(X_train, y_train)
    return clf_cal


def _season_sample_weights(df: pd.DataFrame, scale: float) -> np.ndarray:
    """Poids croissants avec la saison (scale>0 : privilégie 2024–2026 vs années 2000)."""
    s = pd.to_numeric(df["season"], errors="coerce").fillna(
        2000).to_numpy(dtype=float)
    s0, s1 = float(np.min(s)), float(np.max(s))
    span = s1 - s0 + 1e-6
    w = np.exp(scale * (s - s0) / span)
    w *= len(w) / float(np.sum(w))
    return w.astype(np.float64)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--target", choices=["podium", "top10", "dnf"], required=True
    )
    parser.add_argument("--fast", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument(
        "--dnf-logreg",
        action="store_true",
        help="Pour target=dnf : base LogisticRegression régularisée + calibration sigmoid (événements rares)",
    )
    parser.add_argument(
        "--session",
        choices=("race", "sprint"),
        default="race",
        help="race : train_race/train.parquet → models/advanced ; sprint : train_sprint → models/sprint",
    )
    parser.add_argument(
        "--no-final-refit",
        action="store_true",
        help="Ne pas ré-entraîner sur tout le dataset après le score valid (comportement ancien, déconseillé).",
    )
    parser.add_argument(
        "--recency-scale",
        type=float,
        default=0.0,
        metavar="S",
        help="Si S>0 : sample_weight ~ exp(S * (season-min)/(max-min)) sur le jeu d'entraînement final.",
    )
    args = parser.parse_args()

    if args.session == "race":
        pq = PROCESSED_DIR / "train_race.parquet"
        if not pq.exists():
            pq = PROCESSED_DIR / "train.parquet"
    else:
        pq = PROCESSED_DIR / "train_sprint.parquet"

    df = read_parquet(pq)
    X = build_features(df)
    y = get_target(df, args.target)

    train_mask, valid_mask = get_train_valid_masks(df)
    X_train, y_train = X[train_mask], y[train_mask]
    X_valid, y_valid = X[valid_mask], y[valid_mask]

    X_train, y_train, X_valid, y_valid = apply_sample_limit(
        X_train, y_train, X_valid, y_valid, args.limit
    )

    unique_classes = np.unique(y_train)
    if len(unique_classes) < 2:
        print(
            f"Warning: Only one class present in target. Skipping target '{args.target}'."
        )
        return

    use_logreg_dnf = args.target == "dnf" and args.dnf_logreg
    if use_logreg_dnf:
        base = LogisticRegression(
            C=0.5,
            max_iter=800,
            class_weight="balanced",
            random_state=42,
        )
        clf_cal = CalibratedClassifierCV(base, method="sigmoid", cv=3)
        clf_cal.fit(X_train, y_train)
    else:
        clf_cal = fit_calibrated_lgbm(X_train, y_train, fast=args.fast)

    if len(unique_classes) == 2:
        proba = clf_cal.predict_proba(X_valid)[:, 1]
    else:
        proba = clf_cal.predict_proba(X_valid)

    metrics = compute_metrics(y_valid, proba)

    # Artefact prod : ré-entraîner sur toutes les lignes (la valid sert uniquement aux métriques / courbes).
    # Ancien comportement : le joblib n'était calibré que sur ~70 % des GP les plus anciens → données
    # récentes absentes de l'entraînement, prédictions futures très dégradées.
    if not args.no_final_refit:
        X_all, y_all = X, y
        df_all = df
        if args.limit and args.limit > 0:
            X_all = X.iloc[: args.limit]
            y_all = y[: args.limit]
            df_all = df.iloc[: args.limit].reset_index(drop=True)
        if len(X_all) < 2 or len(np.unique(y_all)) < 2:
            print("Warning: final refit skipped (données insuffisantes).")
        else:
            w_final = None
            if args.recency_scale and args.recency_scale > 0:
                w_final = _season_sample_weights(df_all, args.recency_scale)
            if use_logreg_dnf:
                base = LogisticRegression(
                    C=0.5,
                    max_iter=800,
                    class_weight="balanced",
                    random_state=42,
                )
                clf_cal = CalibratedClassifierCV(base, method="sigmoid", cv=3)
                if w_final is not None:
                    clf_cal.fit(X_all, y_all, sample_weight=w_final)
                else:
                    clf_cal.fit(X_all, y_all)
            else:
                clf_cal = fit_calibrated_lgbm(
                    X_all,
                    y_all,
                    fast=args.fast,
                    sample_weight=w_final,
                )
            print(
                "→ Modèle final : ré-entraînement sur "
                f"{len(X_all)} lignes (100 % du jeu, hors --limit)."
            )
    else:
        print(
            "Attention : --no-final-refit — le joblib = sous-jeu train (~70 % des GP)."
        )

    suffix = "logreg_cal" if use_logreg_dnf else "lgbm_cal"
    if args.session == "sprint":
        out_dir = SPRINT_MODELS_DIR / args.target / (
            "logreg" if use_logreg_dnf else "lgbm"
        )
        fname = (
            f"lgbm_sprint_{args.target}.joblib"
            if not use_logreg_dnf
            else f"logreg_sprint_{args.target}.joblib"
        )
    else:
        out_dir = ADVANCED_DIR / args.target / \
            ("logreg" if use_logreg_dnf else "lgbm")
        fname = "logreg_cal.joblib" if use_logreg_dnf else "lgbm_cal.joblib"
    out_dir.mkdir(parents=True, exist_ok=True)
    dump(clf_cal, out_dir / fname)

    plot_roc_curve(y_valid, proba, out_dir / f"{suffix}_roc.png")
    plot_pr_curve(y_valid, proba, out_dir / f"{suffix}_pr.png")
    plot_calibration_curve(y_valid, proba, out_dir /
                           f"{suffix}_calibration.png")

    metrics_path = (
        SPRINT_MODELS_DIR / "metrics" / "metrics.csv"
        if args.session == "sprint"
        else ADVANCED_DIR / "metrics" / "metrics.csv"
    )
    save_metrics_csv(
        {
            "model": suffix,
            "target": args.target,
            "session": args.session,
            **metrics,
        },
        metrics_path,
    )


if __name__ == "__main__":
    main()
