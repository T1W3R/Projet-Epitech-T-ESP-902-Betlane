from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss, log_loss
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import matplotlib.pyplot as plt


def compute_metrics(y_true: np.ndarray, y_proba: np.ndarray) -> dict:
    y_true_bin = y_true.astype(int)
    roc = roc_auc_score(y_true_bin, y_proba) if len(
        np.unique(y_true_bin)) > 1 else np.nan
    pr = average_precision_score(y_true_bin, y_proba) if len(
        np.unique(y_true_bin)) > 1 else np.nan
    brier = brier_score_loss(y_true_bin, y_proba)
    ll = log_loss(y_true_bin, np.vstack(
        [1 - y_proba, y_proba]).T, labels=[0, 1])
    return {"roc_auc": roc, "pr_auc": pr, "brier": brier, "logloss": ll}


def plot_roc_curve(y_true: np.ndarray, y_proba: np.ndarray, out: Path) -> None:
    from sklearn.metrics import RocCurveDisplay
    RocCurveDisplay.from_predictions(y_true, y_proba)
    out.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(out)
    plt.close()


def plot_pr_curve(y_true: np.ndarray, y_proba: np.ndarray, out: Path) -> None:
    from sklearn.metrics import PrecisionRecallDisplay
    PrecisionRecallDisplay.from_predictions(y_true, y_proba)
    out.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(out)
    plt.close()


def plot_calibration_curve(y_true: np.ndarray, y_proba: np.ndarray, out: Path, n_bins: int = 10) -> None:
    from sklearn.calibration import calibration_curve
    prob_true, prob_pred = calibration_curve(
        y_true, y_proba, n_bins=n_bins, strategy="quantile")
    plt.figure()
    plt.plot(prob_pred, prob_true, marker="o")
    plt.plot([0, 1], [0, 1], linestyle="--")
    plt.xlabel("moyenne prédite")
    plt.ylabel("fréquence observée")
    out.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(out)
    plt.close()


def save_metrics_csv(row: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame([row])
    if path.exists():
        df_existing = pd.read_csv(path)
        df = pd.concat([df_existing, df], ignore_index=True)
    df.to_csv(path, index=False)


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    mape = np.mean(np.abs((y_true - y_pred) / np.clip(y_true, 1, None))) * 100
    r2 = r2_score(y_true, y_pred)
    return {"mae": mae, "rmse": rmse, "mape": mape, "r2": r2}


def plot_residuals(y_true: np.ndarray, y_pred: np.ndarray, out: Path) -> None:
    residuals = y_true - y_pred
    plt.figure(figsize=(10, 6))
    plt.scatter(y_pred, residuals, alpha=0.5)
    plt.axhline(y=0, color='r', linestyle='--')
    plt.xlabel('Prédiction')
    plt.ylabel('Résidus')
    plt.title('Analyse des résidus')
    out.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(out)
    plt.close()


def compute_shap_importances(model, X: pd.DataFrame, out_dir: Path, max_samples: int = 100) -> None:
    try:
        import shap
        sample_size = min(len(X), max_samples)
        X_sample = X.sample(n=sample_size) if len(X) > max_samples else X
        explainer = shap.Explainer(model, X_sample)
        shap_values = explainer(X_sample)
        plt.figure(figsize=(10, 8))
        shap.summary_plot(shap_values, X_sample, show=False)
        out_path = out_dir / "shap_summary.png"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        plt.savefig(out_path, bbox_inches='tight')
        plt.close()
        shap_importance = pd.DataFrame({
            'feature': X.columns,
            'importance': np.abs(shap_values.values).mean(0)
        }).sort_values('importance', ascending=False)
        shap_importance.to_csv(out_dir / "shap_importance.csv", index=False)
    except ImportError:
        pass
