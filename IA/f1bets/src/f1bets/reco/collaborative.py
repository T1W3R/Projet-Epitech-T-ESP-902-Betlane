import numpy as np
import pandas as pd
from surprise import SVD, Dataset, Reader
from typing import List, Tuple
import logging

logger = logging.getLogger(__name__)


def build_user_item_matrix(user_bets: pd.DataFrame) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Construit matrice utilisateur-item depuis historique des paris

    Args:
        user_bets: DataFrame avec colonnes [user_id, driver_id, bet_outcome, result_points]

    Returns:
        Tuple (user_driver_matrix, driver_stats)
    """

    user_bets_success = user_bets[user_bets["result_points"] > 0].copy()

    user_driver_matrix = user_bets_success.groupby(["user_id", "driver_id"])[
        "result_points"].sum().unstack(fill_value=0)

    driver_stats = user_bets.groupby("driver_id").agg({
        "result_points": ["mean", "sum", "count"]
    }).rename(columns={
        "result_points": "avg_points"
    })

    logger.info(
        f"Built matrix: {len(user_driver_matrix)} users x {len(user_driver_matrix.columns)} drivers")

    return user_driver_matrix, driver_stats.reset_index()


def train_collaborative_model(user_bets: pd.DataFrame, n_factors: int = 50) -> SVD:
    """
    Entraîne modèle SVD pour collaborative filtering

    Args:
        user_bets: DataFrame avec colonnes [user_id, driver_id, result_points]
        n_factors: Nombre de facteurs latents

    Returns:
        Modèle SVD entraîné
    """

    reader = Reader(rating_scale=(0, 10))
    data = Dataset.load_from_df(
        user_bets[["user_id", "driver_id", "result_points"]], reader)

    trainset = data.build_full_trainset()

    model = SVD(n_factors=n_factors, random_state=42)
    model.fit(trainset)

    logger.info(f"Trained SVD model with {n_factors} factors")

    return model


def predict_driver_score(model: SVD, user_id: str, driver_id: str) -> float:
    """
    Prédit le score qu'un utilisateur donnerait à un pilote

    Args:
        model: Modèle SVD entraîné
        user_id: ID utilisateur
        driver_id: ID pilote

    Returns:
        Score prédit
    """

    try:
        pred = model.predict(user_id, driver_id)
        return pred.est
    except:
        return 0.0


def get_top_recommendations(model: SVD, user_id: str, available_drivers: List[str],
                            top_n: int = 10) -> pd.DataFrame:
    """
    Recommande top N pilotes pour un utilisateur

    Args:
        model: Modèle SVD entraîné
        user_id: ID utilisateur
        available_drivers: Liste des pilotes disponibles
        top_n: Nombre de recommandations

    Returns:
        DataFrame avec [driver_id, predicted_score]
    """

    predictions = []
    for driver_id in available_drivers:
        score = predict_driver_score(model, user_id, driver_id)
        predictions.append({"driver_id": driver_id, "predicted_score": score})

    df = pd.DataFrame(predictions)
    df = df.sort_values("predicted_score", ascending=False).head(top_n)

    return df
