"""
Constantes partagées (features ML, pilotes, écuries).
"""

from __future__ import annotations

# Colonnes utilisées par les modèles podium / top10 / DNF (ordre stable).
# Points championnat (course principale) par position 1..20 (11+ = 0).
F1_POSITION_POINTS: tuple[int, ...] = (
    25,
    18,
    15,
    12,
    10,
    8,
    6,
    4,
    2,
    1,
) + (0,) * 10

FEATURE_COLUMNS: tuple[str, ...] = (
    "grid",
    "qual_pos",
    "driver_form_3",
    "driver_form_5",
    "team_form_3",
    "team_form_5",
    "qual_delta",
    "circuit_perf_driver",
    "weather_risk",
    "team_reliability",
    "driver_aggression",
    "pitstop_avg",
    "driver_circuit_interaction",
    "team_circuit_interaction",
    "tire_degradation_proxy",
    "grid_to_position_ratio",
    "championship_position",
    "points_cumul_season",
    "sprint_form_3",
    "sprint_grid",
    "sprint_finish",
    "sprint_to_race_delta",
)

# Clé normalisée (minuscule) -> nom d'affichage (sentiment, extraction substring).
F1_DRIVERS: dict[str, str] = {
    "verstappen": "Max Verstappen",
    "hamilton": "Lewis Hamilton",
    "leclerc": "Charles Leclerc",
    "norris": "Lando Norris",
    "sainz": "Carlos Sainz",
    "russell": "George Russell",
    "piastri": "Oscar Piastri",
    "alonso": "Fernando Alonso",
    "gasly": "Pierre Gasly",
    "ocon": "Esteban Ocon",
    "stroll": "Lance Stroll",
    "tsunoda": "Yuki Tsunoda",
    "ricciardo": "Daniel Ricciardo",
    "hulkenberg": "Nico Hulkenberg",
    "bottas": "Valtteri Bottas",
    "zhou": "Guanyu Zhou",
    "magnussen": "Kevin Magnussen",
    "albon": "Alexander Albon",
    "sargeant": "Logan Sargeant",
    "perez": "Sergio Perez",
    "bearman": "Oliver Bearman",
    "lawson": "Liam Lawson",
    "colapinto": "Franco Colapinto",
    "doohan": "Jack Doohan",
    "antonelli": "Kimi Antonelli",
    "hadjar": "Isack Hadjar",
    "bortoleto": "Gabriel Bortoleto",
}

# Circuits avec weekend sprint (calendrier 2026 — ids Jolpica / Ergast).
SPRINT_CIRCUITS_2026: frozenset[str] = frozenset(
    {
        "shanghai",
        "miami",
        "spa",
        "americas",
        "austin",
        "interlagos",
        "losail",
        "lusail",
    }
)

F1_TEAMS: frozenset[str] = frozenset(
    {
        "red bull",
        "redbull",
        "mercedes",
        "ferrari",
        "mclaren",
        "aston martin",
        "alpine",
        "williams",
        "haas",
        "rb",
        "alphatauri",
        "alfa romeo",
        "sauber",
        "kick sauber",
    }
)

# Nom complet -> alias pour détection par mots entiers (preprocess).
DRIVER_ALIASES: dict[str, list[str]] = {
    "Max Verstappen": ["verstappen", "max", "mad max"],
    "Lewis Hamilton": ["hamilton", "lewis", "ham"],
    "Charles Leclerc": ["leclerc", "charles"],
    "Lando Norris": ["norris", "lando"],
    "Carlos Sainz": ["sainz", "carlos"],
    "George Russell": ["russell", "george"],
    "Oscar Piastri": ["piastri", "oscar"],
    "Fernando Alonso": ["alonso", "fernando", "nando"],
    "Pierre Gasly": ["gasly", "pierre"],
    "Esteban Ocon": ["ocon", "esteban"],
    "Sergio Perez": ["perez", "checo"],
    "Yuki Tsunoda": ["tsunoda", "yuki"],
    "Liam Lawson": ["lawson", "liam"],
    "Oliver Bearman": ["bearman", "ollie"],
    "Kimi Antonelli": ["antonelli", "kimi"],
    "Isack Hadjar": ["hadjar", "isack"],
    "Gabriel Bortoleto": ["bortoleto", "gabriel"],
    "Alexander Albon": ["albon", "alex"],
    "Jack Doohan": ["doohan", "jack"],
    "Nico Hulkenberg": ["hulkenberg", "hulk", "nico"],
    "Lance Stroll": ["stroll", "lance"],
    "Daniel Ricciardo": ["ricciardo", "daniel", "danny ric"],
    "Valtteri Bottas": ["bottas", "valtteri"],
    "Guanyu Zhou": ["zhou", "guanyu"],
    "Kevin Magnussen": ["magnussen", "kevin"],
    "Logan Sargeant": ["sargeant", "logan"],
    "Franco Colapinto": ["colapinto", "franco"],
}
