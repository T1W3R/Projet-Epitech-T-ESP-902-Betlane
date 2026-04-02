"""Fixtures partagées pour les tests f1bets."""

from __future__ import annotations

import pandas as pd
import pytest


@pytest.fixture
def sample_results_df() -> pd.DataFrame:
    """Lignes résultats minimales pour merges / features."""
    return pd.DataFrame(
        {
            "season": [2024, 2024, 2024],
            "round": [1, 1, 1],
            "driver_id": ["d1", "d2", "d3"],
            "constructor_id": ["c1", "c1", "c2"],
            "grid": [1, 2, 3],
            "position": [1, 2, 3],
            "status": ["Finished", "Finished", "Accident"],
            "points": [25, 18, 0],
            "fastest_lap": [1, 2, 3],
            "pitstops": [2, 2, 1],
        }
    )


@pytest.fixture
def sample_qualifying_df() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "season": [2024, 2024, 2024],
            "round": [1, 1, 1],
            "driver_id": ["d1", "d2", "d3"],
            "q1": ["1:20.0", "1:21.0", "1:22.0"],
            "q2": ["1:19.5", "1:20.5", "1:21.5"],
            "q3": ["1:19.0", "1:20.0", "1:21.0"],
            "qual_pos": [1, 2, 3],
        }
    )


@pytest.fixture
def sample_races_df() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "season": [2024],
            "round": [1],
            "grand_prix_date": ["2024-03-02"],
            "circuit_id": ["monaco"],
            "circuit_name": ["Monaco"],
            "country": ["MC"],
        }
    )
