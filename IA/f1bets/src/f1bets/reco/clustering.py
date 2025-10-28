import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from typing import List
import logging

logger = logging.getLogger(__name__)


def cluster_users(user_features: pd.DataFrame, n_clusters: int = 5) -> np.ndarray:
    """
    Clustering utilisateurs basé sur leurs préférences

    Args:
        user_features: DataFrame avec colonnes [user_id, avg_podium_bet, avg_top10_bet, favorite_team, risk_tolerance]
        n_clusters: Nombre de clusters

    Returns:
        Array des labels de cluster
    """

    feature_cols = [col for col in user_features.columns if col != "user_id"]

    if len(feature_cols) == 0:
        logger.warning("No features for clustering")
        return np.zeros(len(user_features))

    X = user_features[feature_cols].fillna(0).values

    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    labels = kmeans.fit_predict(X)

    logger.info(
        f"Clustered {len(user_features)} users into {n_clusters} groups")

    return labels


def get_user_cluster(user_id: str, user_features: pd.DataFrame,
                     cluster_centers: np.ndarray) -> int:
    """
    Trouve le cluster d'appartenance d'un utilisateur

    Args:
        user_id: ID de l'utilisateur
        user_features: Features de l'utilisateur
        cluster_centers: Centres des clusters

    Returns:
        Index du cluster
    """

    if user_id not in user_features["user_id"].values:
        return 0

    user_row = user_features[user_features["user_id"] == user_id].iloc[0]
    feature_cols = [col for col in user_features.columns if col != "user_id"]
    user_vector = user_row[feature_cols].fillna(0).values

    distances = np.linalg.norm(cluster_centers - user_vector, axis=1)
    cluster = np.argmin(distances)

    return int(cluster)


def recommend_by_cluster(user_cluster: int, cluster_preferences: dict) -> List[str]:
    """
    Recommande des drivers basés sur les préférences du cluster

    Args:
        user_cluster: Cluster de l'utilisateur
        cluster_preferences: Dict {cluster_id: [favorite_drivers]}

    Returns:
        Liste de drivers recommandés
    """

    return cluster_preferences.get(user_cluster, [])
