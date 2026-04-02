"""
Mise à jour incrémentale des CSV ``data/raw`` pour une saison via l’API Jolpica
(+ météo FastF1 optionnelle pour les manches terminées).

Voir README : ``python -m f1bets fetch --season 2026``.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

from f1bets.config import RAW_DIR, ensure_directories
from f1bets.data.fetch import (
    normalize_circuits,
    normalize_qualifying,
    normalize_races,
    normalize_results,
    normalize_sprint_qualifying,
    normalize_sprint_results,
)
from f1bets.data.jolpica_client import JolpicaClient
from f1bets.data.schemas import REQUIRED_COLUMNS
from f1bets.utils.io import read_csv, write_csv

logger = logging.getLogger(__name__)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_session_utc(date_str: str | None, time_str: str | None) -> datetime | None:
    if not date_str:
        return None
    t = (time_str or "12:00:00Z").replace("Z", "+00:00")
    if not t.endswith("+00:00") and "T" not in date_str:
        if "+" not in t and "-" not in t[-6:]:
            t = t.rstrip("Z") + "+00:00"
    try:
        if "T" in date_str:
            return datetime.fromisoformat(date_str.replace("Z", "+00:00"))
        return datetime.fromisoformat(f"{date_str}T{t}")
    except ValueError:
        return None


def _race_table_races(data: dict[str, Any]) -> list[dict[str, Any]]:
    rt = data.get("MRData", {}).get("RaceTable") or {}
    races = rt.get("Races") or []
    if isinstance(races, dict):
        return [races]
    return list(races)


def _safe_int(val: Any) -> Any:
    if val is None or val == "":
        return pd.NA
    s = str(val).strip()
    if not s or s.upper() in ("N", "R", "W", "D", "E", "F"):
        return pd.NA
    try:
        return int(float(s))
    except ValueError:
        return pd.NA


def _safe_float(val: Any) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return float("nan")


def schedule_to_races_circuits(
    season: int, races_payload: list[dict[str, Any]]
) -> tuple[pd.DataFrame, pd.DataFrame]:
    race_rows: list[dict[str, Any]] = []
    circuit_rows: list[dict[str, Any]] = []
    seen_c: set[str] = set()

    for r in races_payload:
        c = r.get("Circuit") or {}
        loc = c.get("Location") or {}
        cid = str(c.get("circuitId", "") or "")
        race_rows.append(
            {
                "year": int(r["season"]),
                "round": int(r["round"]),
                "date": r.get("date", ""),
                "circuitId": cid,
                "name": r.get("raceName", ""),
                "country": loc.get("country", ""),
            }
        )
        if cid and cid not in seen_c:
            seen_c.add(cid)
            circuit_rows.append(
                {
                    "circuitId": cid,
                    "name": c.get("circuitName", ""),
                    "country": loc.get("country", ""),
                }
            )

    df_r = normalize_races(pd.DataFrame(race_rows))
    df_c = normalize_circuits(pd.DataFrame(circuit_rows))
    return df_r, df_c


def parse_results_round(
    season: int, round_: int, data: dict[str, Any]
) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for race in _race_table_races(data):
        for res in race.get("Results") or []:
            drv = res.get("Driver") or {}
            cons = res.get("Constructor") or {}
            fl = res.get("FastestLap") or {}
            rank = fl.get("rank") if isinstance(fl, dict) else None
            rows.append(
                {
                    "year": season,
                    "round": round_,
                    "driverId": drv.get("driverId", ""),
                    "constructorId": cons.get("constructorId", ""),
                    "grid": res.get("grid", ""),
                    "position": res.get("position", ""),
                    "status": res.get("status", ""),
                    "points": res.get("points", ""),
                    "rank": rank,
                }
            )
    if not rows:
        return pd.DataFrame(columns=REQUIRED_COLUMNS["results"])
    df = pd.DataFrame(rows)
    df["position"] = df["position"].map(_safe_int)
    df["grid"] = df["grid"].map(_safe_int)
    df["points"] = df["points"].map(_safe_float)
    df["rank"] = df["rank"].map(_safe_int)
    return normalize_results(df)


def parse_qualifying_round(
    season: int, round_: int, data: dict[str, Any]
) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for race in _race_table_races(data):
        for qr in race.get("QualifyingResults") or []:
            drv = qr.get("Driver") or {}
            rows.append(
                {
                    "year": season,
                    "round": round_,
                    "driverId": drv.get("driverId", ""),
                    "q1": qr.get("Q1", ""),
                    "q2": qr.get("Q2", ""),
                    "q3": qr.get("Q3", ""),
                    "position": qr.get("position", ""),
                }
            )
    if not rows:
        return pd.DataFrame(columns=REQUIRED_COLUMNS["qualifying"])
    df = pd.DataFrame(rows)
    df["position"] = df["position"].map(_safe_int)
    return normalize_qualifying(df)


def _qualifying_deadline_utc(race: dict[str, Any]) -> datetime | None:
    q = race.get("Qualifying") or race.get("SprintQualifying")
    if isinstance(q, dict):
        dt = _parse_session_utc(q.get("date"), q.get("time"))
        if dt:
            return dt
    return None


def _race_deadline_utc(race: dict[str, Any]) -> datetime | None:
    return _parse_session_utc(race.get("date"), race.get("time"))


def fetch_driver_standings_table(client: JolpicaClient, season: int) -> pd.DataFrame:
    data = client.get_json(f"{season}/driverstandings.json", {"limit": 1000})
    lists_ = (
        data.get("MRData", {})
        .get("StandingsTable", {})
        .get("StandingsLists")
    )
    if isinstance(lists_, dict):
        lists_ = [lists_]
    rows: list[dict[str, Any]] = []
    for block in lists_ or []:
        rnd = block.get("round", "")
        for st in block.get("DriverStandings") or []:
            drv = st.get("Driver") or {}
            cons_list = st.get("Constructors") or []
            cons = cons_list[0] if cons_list else {}
            rows.append(
                {
                    "season": season,
                    "round_after": rnd,
                    "position": st.get("position", ""),
                    "points": st.get("points", ""),
                    "wins": st.get("wins", ""),
                    "driver_id": str(drv.get("driverId", "")),
                    "constructor_id": str(cons.get("constructorId", "")),
                }
            )
    return pd.DataFrame(rows)


def fetch_constructor_standings_table(client: JolpicaClient, season: int) -> pd.DataFrame:
    data = client.get_json(
        f"{season}/constructorstandings.json", {"limit": 1000})
    lists_ = (
        data.get("MRData", {})
        .get("StandingsTable", {})
        .get("StandingsLists")
    )
    if isinstance(lists_, dict):
        lists_ = [lists_]
    rows: list[dict[str, Any]] = []
    for block in lists_ or []:
        rnd = block.get("round", "")
        for st in block.get("ConstructorStandings") or []:
            c = st.get("Constructor") or {}
            rows.append(
                {
                    "season": season,
                    "round_after": rnd,
                    "position": st.get("position", ""),
                    "points": st.get("points", ""),
                    "wins": st.get("wins", ""),
                    "constructor_id": str(c.get("constructorId", "")),
                }
            )
    return pd.DataFrame(rows)


def _load_raw_table_optional(name: str) -> pd.DataFrame:
    path = RAW_DIR / f"{name}.csv"
    if not path.exists():
        return pd.DataFrame(columns=REQUIRED_COLUMNS[name])
    try:
        return read_csv(path)
    except (OSError, ValueError, pd.errors.EmptyDataError):
        return pd.DataFrame(columns=REQUIRED_COLUMNS[name])


def _strip_season(df: pd.DataFrame, season: int, col: str = "season") -> pd.DataFrame:
    if df.empty or col not in df.columns:
        return df
    s = pd.to_numeric(df[col], errors="coerce")
    return df[s != int(season)].copy()


def _merge_circuits(existing: pd.DataFrame, new_c: pd.DataFrame) -> pd.DataFrame:
    if existing.empty:
        return new_c
    if new_c.empty:
        return existing
    ex = existing.copy()
    ex["circuit_id"] = ex["circuit_id"].astype(str)
    new_c = new_c.copy()
    new_c["circuit_id"] = new_c["circuit_id"].astype(str)
    new_only = new_c[~new_c["circuit_id"].isin(set(ex["circuit_id"]))]
    return pd.concat([ex, new_only], ignore_index=True)


def fastf1_weather_for_round(season: int, round_: int) -> dict[str, Any] | None:
    try:
        import fastf1
    except ImportError:
        logger.warning(
            "FastF1 non installé — météo ignorée (pip install -e \".[fetch]\")")
        return None
    try:
        fastf1.Cache.enable_cache(Path.home() / ".cache" / "fastf1")
    except Exception:
        pass
    try:
        session = fastf1.get_session(int(season), int(round_), "R")
        try:
            session.load(laps=False, telemetry=False)
        except TypeError:
            session.load()
        w = session.weather_data
        if w is None or len(w) == 0:
            return {
                "season": season,
                "round": round_,
                "air_temp_c": pd.NA,
                "track_temp_c": pd.NA,
                "rain_bool": 0,
            }
        air_col = "AirTemp" if "AirTemp" in w.columns else None
        tr_col = "TrackTemp" if "TrackTemp" in w.columns else None
        rain_col = "Rainfall" if "Rainfall" in w.columns else None
        air = (
            pd.to_numeric(w[air_col], errors="coerce").mean()
            if air_col
            else float("nan")
        )
        tr = (
            pd.to_numeric(w[tr_col], errors="coerce").mean()
            if tr_col
            else float("nan")
        )
        rain = 0
        if rain_col:
            rain = int(
                pd.to_numeric(w[rain_col], errors="coerce").fillna(0).max() > 0
            )
        return {
            "season": season,
            "round": round_,
            "air_temp_c": air if pd.notna(air) else pd.NA,
            "track_temp_c": tr if pd.notna(tr) else pd.NA,
            "rain_bool": rain,
        }
    except Exception as e:
        logger.warning("FastF1 météo échouée (s=%s r=%s): %s",
                       season, round_, e)
        return None


def run_fetch_season(
    season: int,
    *,
    use_fastf1: bool = True,
    write_standings: bool = True,
    client: JolpicaClient | None = None,
) -> None:
    """
    Met à jour ``circuits``, ``races``, ``results``, ``qualifying``, ``weather``
    pour la saison demandée sans retirer les autres saisons des CSV.
    """
    ensure_directories()
    cli = client or JolpicaClient()
    now = _utc_now()

    sched = cli.get_json(f"{season}.json", {"limit": 1000})
    races_raw = _race_table_races(sched)
    if not races_raw:
        logger.warning(
            "Aucune course dans le calendrier Jolpica pour la saison %s", season)
        return

    df_races_new, df_circuits_new = schedule_to_races_circuits(
        season, races_raw)

    results_parts: list[pd.DataFrame] = []
    qual_parts: list[pd.DataFrame] = []
    weather_rows: list[dict[str, Any]] = []

    for race in races_raw:
        rnd = int(race["round"])
        q_deadline = _qualifying_deadline_utc(race)
        r_deadline = _race_deadline_utc(race)

        fetch_q = q_deadline is not None and q_deadline < now
        if not fetch_q and r_deadline is not None and r_deadline < now:
            fetch_q = True

        if fetch_q:
            try:
                qd = cli.get_json(
                    f"{season}/{rnd}/qualifying.json", {"limit": 1000})
                qdf = parse_qualifying_round(season, rnd, qd)
                if not qdf.empty:
                    qual_parts.append(qdf)
            except Exception as e:
                logger.debug(
                    "Qualifying indisponible s=%s r=%s: %s", season, rnd, e)

        if r_deadline is not None and r_deadline < now:
            try:
                rd = cli.get_json(
                    f"{season}/{rnd}/results.json", {"limit": 1000})
                rdf = parse_results_round(season, rnd, rd)
                if not rdf.empty:
                    results_parts.append(rdf)
            except Exception as e:
                logger.warning(
                    "Résultats indisponibles s=%s r=%s: %s", season, rnd, e)

            if use_fastf1:
                wrow = fastf1_weather_for_round(season, rnd)
                if wrow:
                    weather_rows.append(wrow)

    df_results_new = (
        pd.concat(results_parts, ignore_index=True)
        if results_parts
        else pd.DataFrame(columns=REQUIRED_COLUMNS["results"])
    )
    df_qual_new = (
        pd.concat(qual_parts, ignore_index=True)
        if qual_parts
        else pd.DataFrame(columns=REQUIRED_COLUMNS["qualifying"])
    )
    df_weather_new = (
        pd.DataFrame(weather_rows)
        if weather_rows
        else pd.DataFrame(columns=REQUIRED_COLUMNS["weather"])
    )

    df_circuits = _merge_circuits(
        _load_raw_table_optional("circuits"), df_circuits_new)
    df_races = pd.concat(
        [_strip_season(_load_raw_table_optional(
            "races"), season), df_races_new],
        ignore_index=True,
    )
    df_results = pd.concat(
        [_strip_season(_load_raw_table_optional(
            "results"), season), df_results_new],
        ignore_index=True,
    )
    df_qual = pd.concat(
        [_strip_season(_load_raw_table_optional(
            "qualifying"), season), df_qual_new],
        ignore_index=True,
    )
    df_weather = pd.concat(
        [_strip_season(_load_raw_table_optional(
            "weather"), season), df_weather_new],
        ignore_index=True,
    )

    write_csv(df_circuits, RAW_DIR / "circuits.csv")
    write_csv(df_races, RAW_DIR / "races.csv")
    write_csv(df_results, RAW_DIR / "results.csv")
    write_csv(df_qual, RAW_DIR / "qualifying.csv")
    write_csv(df_weather, RAW_DIR / "weather.csv")

    if write_standings:
        try:
            sd = fetch_driver_standings_table(cli, season)
            sc = fetch_constructor_standings_table(cli, season)
            write_csv(sd, RAW_DIR / f"standings_drivers_{season}.csv")
            write_csv(sc, RAW_DIR / f"standings_constructors_{season}.csv")
        except Exception as e:
            logger.warning("Standings non écrits: %s", e)

    logger.info(
        "Fetch saison %s : courses=%s résultats=%s qualifs=%s météo=%s",
        season,
        len(df_races_new),
        len(df_results_new),
        len(df_qual_new),
        len(df_weather_new),
    )


def sprint_rounds_for_season(client: JolpicaClient, season: int) -> list[int]:
    """Rounds avec clé ``Sprint`` dans le calendrier Jolpica (weekend sprint)."""
    data = client.get_json(f"{int(season)}.json", {"limit": 1000})
    out: list[int] = []
    for race in _race_table_races(data):
        if not race.get("Sprint"):
            continue
        try:
            out.append(int(race["round"]))
        except (TypeError, ValueError):
            continue
    return sorted(set(out))


def fetch_sprint_seasons(
    seasons: list[int] | None = None,
    *,
    client: JolpicaClient | None = None,
) -> None:
    """
    Fetche tous les sprints disponibles pour les saisons données (défaut 2021–2026)
    et écrit ``sprint_results.csv`` / ``sprint_qualifying.csv``.
    """
    ensure_directories()
    cli = client or JolpicaClient()
    if seasons is None:
        seasons = list(range(2021, 2027))

    existing_res = _load_raw_table_optional("sprint_results")
    existing_qual = _load_raw_table_optional("sprint_qualifying")
    for s in seasons:
        existing_res = _strip_season(existing_res, s)
        existing_qual = _strip_season(existing_qual, s)

    res_parts: list[pd.DataFrame] = []
    qual_parts: list[pd.DataFrame] = []
    for season in seasons:
        for rnd in sprint_rounds_for_season(cli, season):
            raw_r = cli.get_sprint_results(season, rnd)
            if not raw_r.empty:
                n = normalize_sprint_results(raw_r)
                n["position"] = n["position"].map(_safe_int)
                n["grid"] = n["grid"].map(_safe_int)
                n["points"] = n["points"].map(_safe_float)
                n["fastest_lap"] = n["fastest_lap"].map(_safe_int)
                res_parts.append(n)
            raw_q = cli.get_sprint_qualifying(season, rnd)
            if not raw_q.empty:
                q = normalize_sprint_qualifying(raw_q)
                q["sq_pos"] = q["sq_pos"].map(_safe_int)
                qual_parts.append(q)

    df_new_res = (
        pd.concat(res_parts, ignore_index=True)
        if res_parts
        else pd.DataFrame(columns=REQUIRED_COLUMNS["sprint_results"])
    )
    df_new_qual = (
        pd.concat(qual_parts, ignore_index=True)
        if qual_parts
        else pd.DataFrame(columns=REQUIRED_COLUMNS["sprint_qualifying"])
    )

    df_res = pd.concat([existing_res, df_new_res], ignore_index=True)
    df_qual = pd.concat([existing_qual, df_new_qual], ignore_index=True)

    write_csv(df_res, RAW_DIR / "sprint_results.csv")
    write_csv(df_qual, RAW_DIR / "sprint_qualifying.csv")

    n_events = (
        df_new_res.groupby(["season", "round"]
                           ).ngroups if not df_new_res.empty else 0
    )
    logger.info(
        "Fetch sprints saisons=%s : nouvelles_lignes_sprint=%s weekends_sprint=%s qualifs_sprint=%s",
        seasons,
        len(df_new_res),
        n_events,
        len(df_new_qual),
    )


if __name__ == "__main__":
    import argparse
    import sys

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    p = argparse.ArgumentParser(
        description="Fetch données F1 (sprints Jolpica)")
    p.add_argument(
        "--sprints",
        action="store_true",
        help="Télécharger sprint_results + sprint_qualifying (2021–2026 par défaut).",
    )
    p.add_argument(
        "--season",
        type=int,
        default=None,
        action="append",
        dest="seasons",
        help="Saison à inclure (répétable). Sans --season : 2021–2026.",
    )
    args = p.parse_args()
    if not args.sprints:
        p.print_help()
        sys.exit(2)
    seasons = args.seasons if args.seasons else None
    fetch_sprint_seasons(seasons=seasons)
    sys.exit(0)
