import logging

import pandas as pd

from f1bets.utils.io import load_interim_table, load_raw_table, save_interim

logger = logging.getLogger(__name__)


def derive_incidents_from_status(results: pd.DataFrame) -> pd.DataFrame:
    dnf = results["status"].astype(str).str.contains(
        "DNF|Accident|Collision|Engine|Gearbox|Hydraulics|Electrical|Overheating|Wheel|Brakes|Suspension|Retired|Not Classified",
        case=False,
        regex=True,
    )
    out = results[["season", "round", "driver_id"]].copy()
    out["dnf_bool"] = dnf.fillna(False)
    out["sc_laps"] = pd.Series([pd.NA] * len(out), dtype="Int64")
    return out


def run() -> None:
    try:
        merged = load_interim_table("merged_events")
    except (OSError, FileNotFoundError, ValueError) as e:
        logger.debug("merged_events absent, reconstruction: %s", e)
        results = load_interim_table("clean_results")
        qualifying = load_interim_table("clean_qualifying")
        races = load_interim_table("clean_races")

        merged = results.merge(
            qualifying, on=["season", "round", "driver_id"], how="left"
        )
        merged = merged.merge(races, on=["season", "round"], how="left")

    try:
        incidents = load_interim_table("clean_incidents")
    except (OSError, FileNotFoundError, ValueError) as e:
        logger.debug("clean_incidents absent, dérivation statut: %s", e)
        incidents = derive_incidents_from_status(merged)

    if incidents is not None and not incidents.empty:
        if "dnf_bool" not in merged.columns:
            merged = merged.merge(
                incidents, on=["season", "round", "driver_id"], how="left"
            )

    try:
        circuits = load_raw_table("circuits")
    except (OSError, FileNotFoundError, ValueError) as e:
        logger.debug("circuits.csv absent: %s", e)
        circuits = pd.DataFrame()

    try:
        weather = load_raw_table("weather")
    except (OSError, FileNotFoundError, ValueError) as e:
        logger.debug("weather.csv absent: %s", e)
        weather = pd.DataFrame()

    if not circuits.empty:
        circuits = circuits.copy()
        circuits["circuit_id"] = circuits["circuit_id"].astype(str)
        merged["circuit_id"] = merged["circuit_id"].astype(str)
        merged = merged.merge(
            circuits,
            left_on="circuit_id",
            right_on="circuit_id",
            how="left",
            suffixes=("", "_cir"),
        )

    if not weather.empty:
        merged = merged.merge(weather, on=["season", "round"], how="left")

    save_interim(merged, "merged_enriched")


if __name__ == "__main__":
    run()
