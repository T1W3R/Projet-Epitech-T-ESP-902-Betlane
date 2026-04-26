from __future__ import annotations

import logging
import warnings

import numpy as np
import pandas as pd

from f1bets.config import RAW_DIR
from f1bets.constants import FEATURE_COLUMNS
from f1bets.utils.io import load_interim_table, read_csv, save_processed

logger = logging.getLogger(__name__)


def load_sprint_results_raw() -> pd.DataFrame:
    """Lit ``data/raw/sprint_results.csv`` si présent."""
    p = RAW_DIR / "sprint_results.csv"
    if not p.exists():
        return pd.DataFrame()
    try:
        return read_csv(p)
    except (OSError, ValueError, pd.errors.EmptyDataError):
        return pd.DataFrame()


def _append_sprint_features(
    out: pd.DataFrame,
    sprint_df: pd.DataFrame | None,
) -> pd.DataFrame:
    """Joint forme sprint + grille / arrivée sprint + delta vs course (``position`` = course)."""
    cols = ("sprint_form_3", "sprint_grid",
            "sprint_finish", "sprint_to_race_delta")
    if sprint_df is None or sprint_df.empty:
        for c in cols:
            out[c] = 0.0
        return out
    spr = sprint_df.copy()
    spr["season"] = pd.to_numeric(
        spr["season"], errors="coerce").astype("Int64")
    spr["round"] = pd.to_numeric(spr["round"], errors="coerce").astype("Int64")
    spr["driver_id"] = spr["driver_id"].astype(str)
    spr = spr.sort_values(["driver_id", "season", "round"])
    spr["_sp_pts"] = pd.to_numeric(spr["points"], errors="coerce").fillna(0.0)
    spr["_sp_prev"] = spr.groupby("driver_id", sort=False)["_sp_pts"].shift(1)
    spr["sprint_form_3"] = (
        spr.groupby("driver_id", sort=False)["_sp_prev"]
        .rolling(window=3, min_periods=1)
        .mean()
        .reset_index(level=0, drop=True)
    )
    spr["sprint_grid"] = pd.to_numeric(spr["grid"], errors="coerce")
    spr["sprint_finish"] = pd.to_numeric(spr["position"], errors="coerce")
    join_keys = ["season", "round", "driver_id"]
    j = spr[join_keys + ["sprint_form_3", "sprint_grid", "sprint_finish"]].copy()
    merged = out.merge(j, on=join_keys, how="left", suffixes=("", "_sprdup"))
    race_pos = pd.to_numeric(merged["position"], errors="coerce")
    merged["sprint_to_race_delta"] = merged["sprint_finish"] - race_pos
    for c in cols:
        merged[c] = pd.to_numeric(merged[c], errors="coerce").fillna(0.0)
    drop_me = [c for c in merged.columns if c.endswith("_sprdup")]
    merged = merged.drop(columns=drop_me, errors="ignore")
    return merged


def _numeric_dnf(df: pd.DataFrame) -> pd.Series:
    if "dnf_bool" in df.columns:
        return pd.to_numeric(df["dnf_bool"], errors="coerce").fillna(0).astype(float)
    return pd.Series(0.0, index=df.index, dtype=float)


def add_team_reliability(df: pd.DataFrame) -> pd.DataFrame:
    """Taux de DNF historique de l'écurie (fenêtre 10 courses, sans fuite)."""
    if df.empty:
        df["team_reliability"] = []
        return df
    df = df.sort_values(["constructor_id", "season", "round"])
    df["_dnf_num"] = _numeric_dnf(df)
    df["_team_dnf_prev"] = df.groupby("constructor_id", sort=False)[
        "_dnf_num"].shift(1)
    df["team_reliability"] = df.groupby("constructor_id", sort=False)[
        "_team_dnf_prev"
    ].transform(lambda s: s.rolling(10, min_periods=1).mean())
    df = df.drop(columns=["_team_dnf_prev", "_dnf_num"], errors="ignore")
    df["team_reliability"] = df["team_reliability"].fillna(0.0)
    return df


def add_driver_aggression(df: pd.DataFrame) -> pd.DataFrame:
    """Taux d'incidents (accident/collision) sur fenêtre 10 courses."""
    if df.empty:
        df["driver_aggression"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    if "status" in df.columns:
        incident = (
            df["status"]
            .astype(str)
            .str.contains(
                r"Accident|Collision|Spin|Contact|Spun",
                case=False,
                regex=True,
            )
            .astype(float)
        )
    else:
        incident = pd.Series(0.0, index=df.index, dtype=float)
    df["_drv_inc"] = incident.values if hasattr(
        incident, "values") else incident
    df["_drv_inc_prev"] = df.groupby("driver_id", sort=False)[
        "_drv_inc"].shift(1)
    df["driver_aggression"] = df.groupby("driver_id", sort=False)[
        "_drv_inc_prev"
    ].transform(lambda s: s.rolling(10, min_periods=1).mean())
    df = df.drop(columns=["_drv_inc", "_drv_inc_prev"], errors="ignore")
    df["driver_aggression"] = df["driver_aggression"].fillna(0.0)
    return df


def add_pitstop_avg(df: pd.DataFrame) -> pd.DataFrame:
    """Moyenne glissante du nombre de pit stops (5 courses)."""
    if df.empty:
        df["pitstop_avg"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    if "pitstops" in df.columns:
        df["_ps"] = pd.to_numeric(df["pitstops"], errors="coerce")
    else:
        df["_ps"] = 0.0
    df["_ps_prev"] = df.groupby("driver_id", sort=False)["_ps"].shift(1)
    df["pitstop_avg"] = df.groupby("driver_id", sort=False)["_ps_prev"].transform(
        lambda s: s.rolling(5, min_periods=1).mean()
    )
    df = df.drop(columns=["_ps", "_ps_prev"], errors="ignore")
    df["pitstop_avg"] = df["pitstop_avg"].fillna(0.0)
    return df


def add_championship_features(df: pd.DataFrame) -> pd.DataFrame:
    """Points cumulés avant la course courante et rang relatif au championnat."""
    if df.empty:
        df["points_cumul_season"] = []
        df["championship_position"] = []
        return df
    df = df.sort_values(["season", "round", "driver_id"])
    pts = pd.to_numeric(df["points"], errors="coerce").fillna(0.0)
    df["_pts_row"] = pts
    df["points_cumul_season"] = (
        df.groupby(["season", "driver_id"], group_keys=False)["_pts_row"]
        .cumsum()
        .sub(df["_pts_row"])
    )
    df["championship_position"] = df.groupby(["season", "round"], group_keys=False)[
        "points_cumul_season"
    ].rank(ascending=False, pct=True)
    df = df.drop(columns=["_pts_row"], errors="ignore")
    return df


def add_grid_to_position_ratio(df: pd.DataFrame) -> pd.DataFrame:
    """Ratio historique grille / position (moyenne glissante 5 courses)."""
    if df.empty:
        df["grid_to_position_ratio"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    g = pd.to_numeric(df["grid"], errors="coerce")
    p = pd.to_numeric(df["position"], errors="coerce")
    ratio = (g / p.clip(lower=1)).replace([np.inf, -np.inf], np.nan)
    df["_gpr"] = ratio
    df["_gpr_prev"] = df.groupby("driver_id")["_gpr"].shift(1)
    df["grid_to_position_ratio"] = (
        df.groupby("driver_id", group_keys=False)["_gpr_prev"]
        .rolling(window=5, min_periods=1)
        .mean()
        .reset_index(level=0, drop=True)
    )
    df = df.drop(columns=["_gpr", "_gpr_prev"], errors="ignore")
    df["grid_to_position_ratio"] = df["grid_to_position_ratio"].fillna(1.0)
    return df


def add_tire_degradation_proxy(df: pd.DataFrame) -> pd.DataFrame:
    """Proxy : moyenne glissante (position - grille) sur 3 courses (perte vs départ)."""
    if df.empty:
        df["tire_degradation_proxy"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    g = pd.to_numeric(df["grid"], errors="coerce")
    p = pd.to_numeric(df["position"], errors="coerce")
    delta = (p - g).fillna(0.0)
    df["_delta_gp"] = delta
    df["_delta_prev"] = df.groupby("driver_id")["_delta_gp"].shift(1)
    df["tire_degradation_proxy"] = (
        df.groupby("driver_id", group_keys=False)["_delta_prev"]
        .rolling(window=3, min_periods=1)
        .mean()
        .reset_index(level=0, drop=True)
    )
    df = df.drop(columns=["_delta_gp", "_delta_prev"], errors="ignore")
    df["tire_degradation_proxy"] = df["tire_degradation_proxy"].fillna(0.0)
    return df


def add_interaction_features(df: pd.DataFrame) -> pd.DataFrame:
    """Interactions pilote×circuit et équipe×type de circuit."""
    d3 = pd.to_numeric(df["driver_form_3"], errors="coerce").fillna(0.0)
    cpd = pd.to_numeric(df["circuit_perf_driver"], errors="coerce").fillna(0.0)
    t3 = pd.to_numeric(df["team_form_3"], errors="coerce").fillna(0.0)
    ct = pd.to_numeric(df["circuit_type"], errors="coerce").fillna(1.0)
    df["driver_circuit_interaction"] = d3 * cpd
    df["team_circuit_interaction"] = t3 * ct
    return df


def apply_ml_features(
    df: pd.DataFrame,
    sprint_df: pd.DataFrame | None = None,
) -> pd.DataFrame:
    """Pipeline de features ML sans cibles (réutilisable sur historique pour prédiction future)."""
    out = df.copy()
    out = add_rolling_forms(out)
    out = add_qual_delta(out)
    out = add_circuit_perf_driver(out)
    out = add_weather_risk(out)
    out = add_teammate_gap(out)
    out = add_team_dominance(out)
    out = add_driver_consistency(out)
    out = add_circuit_type(out)
    out = add_team_reliability(out)
    out = add_driver_aggression(out)
    out = add_pitstop_avg(out)
    out = add_championship_features(out)
    out = add_grid_to_position_ratio(out)
    out = add_tire_degradation_proxy(out)
    out = add_interaction_features(out)
    out = add_season_progress(out)
    out = _append_sprint_features(out, sprint_df)
    return out


def sort_key(df: pd.DataFrame) -> pd.Series:
    return df["season"].astype("Int64").astype(int) * 100 + df["round"].astype("Int64").astype(int)


def add_rolling_forms(df: pd.DataFrame) -> pd.DataFrame:
    df = df.sort_values(["driver_id", "season", "round"])
    df["driver_points_shift"] = df.groupby("driver_id")["points"].shift(1)
    df["driver_form_3"] = df.groupby("driver_id")["driver_points_shift"].rolling(
        window=3, min_periods=1).mean().reset_index(level=0, drop=True)
    df["driver_form_5"] = df.groupby("driver_id")["driver_points_shift"].rolling(
        window=5, min_periods=1).mean().reset_index(level=0, drop=True)
    df = df.sort_values(["constructor_id", "season", "round"])
    df["team_points_shift"] = df.groupby("constructor_id")["points"].shift(1)
    df["team_form_3"] = df.groupby("constructor_id")["team_points_shift"].rolling(
        window=3, min_periods=1).mean().reset_index(level=0, drop=True)
    df["team_form_5"] = df.groupby("constructor_id")["team_points_shift"].rolling(
        window=5, min_periods=1).mean().reset_index(level=0, drop=True)
    return df


def add_qual_delta(df: pd.DataFrame) -> pd.DataFrame:
    df["qual_delta"] = (df["qual_pos"] - df["grid"]).astype("Int64")
    return df


def add_circuit_perf_driver(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["circuit_perf_driver"] = []
        return df
    df = df.sort_values(["driver_id", "circuit_id", "season", "round"])
    pos_prev = df.groupby(["driver_id", "circuit_id"])['position'].shift(1)
    pos_prev_num = pd.to_numeric(pos_prev, errors="coerce")
    keys = [df["driver_id"], df["circuit_id"]]
    cum_sum = pos_prev_num.groupby(keys).cumsum()
    cum_cnt = pos_prev_num.notna().groupby(keys).cumsum()
    df["circuit_perf_driver"] = (cum_sum / cum_cnt)
    return df


def add_weather_risk(df: pd.DataFrame) -> pd.DataFrame:
    if "rain_bool" not in df.columns:
        df["rain_bool"] = 0
    df["weather_risk"] = pd.to_numeric(
        df["rain_bool"], errors="coerce").fillna(0).astype(int)
    return df


def add_teammate_gap(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["teammate_gap"] = []
        return df
    df = df.sort_values(["constructor_id", "season", "round"])
    # train.parquet peut déjà contenir teammate_pos/teammate_gap : un merge
    # recréerait teammate_pos_x / _y et casserait l'accès à "teammate_pos".
    df = df.drop(columns=["teammate_pos", "teammate_gap"], errors="ignore")
    df_copy = df[["season", "round", "constructor_id",
                  "driver_id", "position"]].copy()
    df_copy["position_num"] = pd.to_numeric(
        df_copy["position"], errors="coerce")
    df_copy = df_copy.dropna(subset=["position_num"])
    df_copy["teammate_pos"] = df_copy.groupby(["constructor_id", "season", "round"])["position_num"].transform(
        lambda x: x.iloc[1] if len(x) > 1 and x.iloc[0] is not None else np.nan
    )
    df_merge = df.merge(df_copy[["season", "round", "driver_id", "teammate_pos"]],
                        on=["season", "round", "driver_id"], how="left")
    position_num = pd.to_numeric(df_merge["position"], errors="coerce")
    df_merge["teammate_gap"] = position_num - df_merge["teammate_pos"]
    return df_merge


def add_team_dominance(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["team_dominance"] = []
        return df
    df_copy = df[["season", "round", "constructor_id", "points"]].copy()
    df_copy["points"] = pd.to_numeric(
        df_copy["points"], errors="coerce").fillna(0)
    team_points_season = df_copy.groupby(["season", "constructor_id"])[
        "points"].transform("sum")
    total_points_season = df_copy.groupby("season")["points"].transform("sum")
    df["team_dominance"] = 100 * team_points_season / \
        total_points_season.fillna(1)
    return df


def add_driver_consistency(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        df["driver_consistency"] = []
        return df
    df = df.sort_values(["driver_id", "season", "round"])
    pos = pd.to_numeric(df["position"], errors="coerce")
    df["driver_consistency"] = pos.groupby(df["driver_id"]).rolling(
        window=5, min_periods=1).std().reset_index(level=0, drop=True)
    return df


def add_circuit_type(df: pd.DataFrame) -> pd.DataFrame:
    street_circuits = ["monaco", "baku",
                       "singapore", "miami", "las_vegas", "jedda"]
    high_speed_circuits = ["monza", "spa",
                           "silverstone", "bahrain", "spielberg"]
    df["circuit_type"] = df["circuit_id"].astype(str).str.lower().apply(
        lambda x: 0 if any(c in x for c in street_circuits)
        else (2 if any(c in x for c in high_speed_circuits) else 1)
    )
    return df


def add_season_progress(df: pd.DataFrame) -> pd.DataFrame:
    # Éviter max_round_x / max_round_y si déjà présent dans les données brutes.
    df = df.drop(columns=["max_round", "season_progress"], errors="ignore")
    rounds_per_season = df.groupby("season")["round"].max()
    df = df.merge(rounds_per_season.rename("max_round"),
                  left_on="season", right_index=True, how="left")
    df["season_progress"] = df["round"].astype(
        float) / df["max_round"].fillna(1)
    return df


def _impute_grid_qual_before_session(e: pd.DataFrame) -> pd.DataFrame:
    """
    Avant qualifs / grille connue : éviter grid=qual=0 pour tous (hors distribution).
    Utilise le classement provisoire au points (points_cumul_season) comme proxy 1..20.
    """
    out = e.copy()
    if "grid" not in out.columns:
        out["grid"] = np.nan
    if "qual_pos" not in out.columns:
        out["qual_pos"] = np.nan
    g = pd.to_numeric(out["grid"], errors="coerce")
    q = pd.to_numeric(out["qual_pos"], errors="coerce")
    pc = pd.to_numeric(out.get("points_cumul_season"), errors="coerce").fillna(
        0.0
    )
    rk = pc.rank(ascending=False, method="first").clip(1, 20).astype(int)

    both = g.isna() & q.isna()
    only_g = g.isna() & q.notna()
    only_q = q.isna() & g.notna()
    if bool(both.any()):
        out.loc[both, "grid"] = rk.loc[both].astype(float)
        out.loc[both, "qual_pos"] = rk.loc[both].astype(float)
    if bool(only_g.any()):
        out.loc[only_g, "grid"] = q.loc[only_g].astype(float)
    if bool(only_q.any()):
        out.loc[only_q, "qual_pos"] = g.loc[only_q].astype(float)
    return out


def add_targets(df: pd.DataFrame) -> pd.DataFrame:
    pos = pd.to_numeric(df["position"], errors="coerce")
    df["target_podium"] = (pos <= 3).fillna(False).astype(int)
    df["target_top10"] = (pos <= 10).fillna(False).astype(int)
    if "dnf_bool" in df.columns:
        df["target_dnf"] = df["dnf_bool"].fillna(False).astype(int)
    else:
        df["target_dnf"] = 0
    return df


def build_future_features(
    history_df: pd.DataFrame,
    season: int,
    round_: int,
    entries_df: pd.DataFrame,
    *,
    sprint_hist: pd.DataFrame | None = None,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    hist = history_df.copy()
    hist["season"] = pd.to_numeric(
        hist["season"], errors="coerce").astype("Int64")
    hist["round"] = pd.to_numeric(
        hist["round"], errors="coerce").astype("Int64")
    key_hist = sort_key(hist)
    target_key = int(season) * 100 + int(round_)
    hist = hist[key_hist < target_key].copy()
    if hist.empty:
        e = entries_df.copy()
        e["driver_id"] = e["driver_id"].astype(str)
        for col in FEATURE_COLUMNS:
            e[col] = 0.0
        return e[["driver_id"]].copy(), e[list(FEATURE_COLUMNS)].fillna(0)

    spr_src = (
        sprint_hist
        if sprint_hist is not None
        else load_sprint_results_raw()
    )
    hist = apply_ml_features(
        hist,
        sprint_df=spr_src if spr_src is not None and not spr_src.empty else None,
    )

    driver_cols = [
        "driver_id",
        "driver_form_3",
        "driver_form_5",
        "position",
        "points",
        "grid",
        "qual_pos",
        "driver_aggression",
        "pitstop_avg",
        "grid_to_position_ratio",
        "tire_degradation_proxy",
        "points_cumul_season",
        "championship_position",
        "driver_consistency",
        "sprint_form_3",
        "sprint_grid",
        "sprint_finish",
        "sprint_to_race_delta",
    ]
    driver_cols = [c for c in driver_cols if c in hist.columns]
    last_driver = (
        hist.sort_values(["driver_id", "season", "round"])
        .groupby("driver_id", group_keys=False)
        .tail(1)[driver_cols]
        .copy()
    )
    last_driver["driver_id"] = last_driver["driver_id"].astype(str)
    last_driver = last_driver.rename(
        columns={
            "position": "last_race_position",
            "points": "last_race_points",
            "grid": "last_race_grid",
            "qual_pos": "last_race_qual_pos",
        }
    )

    team_cols = ["constructor_id", "team_form_3",
                 "team_form_5", "team_reliability"]
    team_cols = [c for c in team_cols if c in hist.columns]
    last_team = (
        hist.sort_values(["constructor_id", "season", "round"])
        .groupby("constructor_id", group_keys=False)
        .tail(1)[team_cols]
        .copy()
    )
    last_team["constructor_id"] = last_team["constructor_id"].astype(str)

    e = entries_df.copy()
    e["driver_id"] = e["driver_id"].astype(str)
    e["constructor_id"] = (
        e["constructor_id"].astype(
            str) if "constructor_id" in e.columns else ""
    )
    e["season"] = int(season)
    e["round"] = int(round_)
    e = e.merge(last_driver, on="driver_id", how="left")
    e = e.merge(last_team, on="constructor_id", how="left")

    if "circuit_id" in e.columns:
        hist_circ = hist[
            ["driver_id", "circuit_id", "season", "round", "circuit_perf_driver"]
        ].dropna(subset=["circuit_perf_driver"])
        if not hist_circ.empty:
            hist_circ = (
                hist_circ.sort_values(
                    ["driver_id", "circuit_id", "season", "round"])
                .groupby(["driver_id", "circuit_id"], group_keys=False)
                .tail(1)
            )
            hist_circ["driver_id"] = hist_circ["driver_id"].astype(str)
            hist_circ["circuit_id"] = hist_circ["circuit_id"].astype(str)
            e["circuit_id"] = e["circuit_id"].astype(str)
            e = e.merge(
                hist_circ[["driver_id", "circuit_id", "circuit_perf_driver"]],
                on=["driver_id", "circuit_id"],
                how="left",
            )
        else:
            e["circuit_perf_driver"] = np.nan
    else:
        e["circuit_perf_driver"] = np.nan

    if "circuit_id" not in e.columns:
        e["circuit_id"] = ""
    e = add_circuit_type(e)
    max_r = hist[hist["season"] == int(season)]["round"].max()
    if pd.isna(max_r) or max_r is None:
        max_r = hist["round"].max()
    if pd.isna(max_r):
        max_r = 24
    e["max_round"] = float(max_r)
    e["season_progress"] = float(round_) / max(float(max_r), 1.0)

    if "grid" not in e.columns:
        e["grid"] = np.nan
    if "qual_pos" not in e.columns:
        e["qual_pos"] = np.nan
    e = _impute_grid_qual_before_session(e)
    e = add_qual_delta(e)
    e = add_weather_risk(e)
    e = add_interaction_features(e)

    for col in FEATURE_COLUMNS:
        if col not in e.columns:
            e[col] = 0.0
    X = e[list(FEATURE_COLUMNS)].fillna(0)
    sub_cols = ["driver_id"]
    for c in ("qual_pos", "grid", "constructor_id", "circuit_id"):
        if c in e.columns:
            sub_cols.append(c)
    sub = e[sub_cols].copy()
    return sub, X


def build_train_dataset(session_type: str = "race") -> pd.DataFrame:
    """
    Construit le jeu d'entraînement parquet.

    - ``race`` : comportement historique (``train.parquet`` + ``train_race.parquet``).
    - ``sprint`` : une ligne par pilote et weekend sprint ; cible = sprint ;
      features course + colonnes sprint (sans ré-entraîner ``apply_ml_features`` sur
      des lignes uniquement sprint : merge sur les lignes course des mêmes GP).
    """
    st = (session_type or "race").strip().lower()
    spr_h = load_sprint_results_raw()

    if st == "race":
        df = load_interim_table("merged_enriched")
        df = apply_ml_features(
            df,
            sprint_df=spr_h if not spr_h.empty else None,
        )
        df = add_targets(df)
        df["season"] = pd.to_numeric(
            df["season"], errors="coerce").astype("Int64")
        df["round"] = pd.to_numeric(
            df["round"], errors="coerce").astype("Int64")
        save_processed(df, "train")
        save_processed(df, "train_race")
        return df

    if st == "sprint":
        merged = load_interim_table("merged_enriched")
        if spr_h.empty:
            warnings.warn(
                "sprint_results.csv absent ou vide — train_sprint.parquet sera vide.",
                UserWarning,
                stacklevel=2,
            )
            empty = pd.DataFrame()
            save_processed(empty, "train_sprint")
            return empty
        race_feat = apply_ml_features(merged, sprint_df=spr_h)
        keys = ["season", "round", "driver_id"]
        spr = spr_h.copy()
        spr["season"] = pd.to_numeric(
            spr["season"], errors="coerce").astype("Int64")
        spr["round"] = pd.to_numeric(
            spr["round"], errors="coerce").astype("Int64")
        spr["driver_id"] = spr["driver_id"].astype(str)
        race_feat["season"] = pd.to_numeric(
            race_feat["season"], errors="coerce").astype("Int64")
        race_feat["round"] = pd.to_numeric(
            race_feat["round"], errors="coerce").astype("Int64")
        race_feat["driver_id"] = race_feat["driver_id"].astype(str)
        sprint_keys = spr[keys].drop_duplicates()
        df = race_feat.merge(sprint_keys, on=keys, how="inner")
        df["position"] = pd.to_numeric(df["sprint_finish"], errors="coerce")
        df["grid"] = pd.to_numeric(df["sprint_grid"], errors="coerce")
        df = add_targets(df)
        df["season"] = pd.to_numeric(
            df["season"], errors="coerce").astype("Int64")
        df["round"] = pd.to_numeric(
            df["round"], errors="coerce").astype("Int64")
        n_ev = df.groupby(["season", "round"]).ngroups
        if n_ev < 20:
            warnings.warn(
                f"train_sprint: seulement {n_ev} weekends sprint (< 20).",
                UserWarning,
                stacklevel=2,
            )
        save_processed(df, "train_sprint")
        logger.info("train_sprint : %s lignes, %s weekends", len(df), n_ev)
        return df

    raise ValueError(f"session_type inconnu: {session_type!r}")


def run() -> None:
    build_train_dataset("race")


if __name__ == "__main__":
    run()
