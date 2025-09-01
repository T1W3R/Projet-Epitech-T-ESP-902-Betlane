import pandas as pd
from f1bets.utils.io import load_interim_table, save_interim


def derive_incidents_from_status(results: pd.DataFrame) -> pd.DataFrame:
    dnf = results["status"].astype(str).str.contains(
        "DNF|Accident|Collision|Engine|Gearbox|Hydraulics|Electrical|Overheating|Wheel|Brakes|Suspension|Retired|Not Classified", case=False, regex=True)
    out = results[["season", "round", "driver_id"]].copy()
    out["dnf_bool"] = dnf.fillna(False)
    out["sc_laps"] = pd.Series([pd.NA] * len(out), dtype="Int64")
    return out


def run() -> None:
    merged = load_interim_table("merged_events")
    circuits = load_interim_table("circuits")
    weather = load_interim_table("weather")
    if "dnf_bool" not in merged.columns:
        incidents = derive_incidents_from_status(merged)
        merged = merged.drop(
            columns=[c for c in ["dnf_bool", "sc_laps"] if c in merged.columns])
        merged = merged.merge(
            incidents, on=["season", "round", "driver_id"], how="left")
    merged = merged.merge(circuits, left_on="circuit_id",
                          right_on="circuit_id", how="left", suffixes=("", "_cir"))
    merged = merged.merge(weather, on=["season", "round"], how="left")
    save_interim(merged, "merged_enriched")


if __name__ == "__main__":
    run()
