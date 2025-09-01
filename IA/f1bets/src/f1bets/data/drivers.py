from typing import Iterable
import json
import urllib.request
import pandas as pd


def get_drivers_fastf1(season: int, round_: int, session: str = "R") -> pd.DataFrame:
    import fastf1
    s = fastf1.get_session(int(season), int(round_), session)
    s.load()
    rows = []
    for num in list(s.drivers):
        info = s.get_driver(num)
        driver_id = str(info.get("DriverNumber", num))
        code = str(info.get("Abbreviation", ""))
        name = str(info.get("FullName", ""))
        rows.append({"driver_id": driver_id, "code": code, "name": name})
    df = pd.DataFrame(rows)
    if df.empty:
        return pd.DataFrame(columns=["driver_id", "code", "name"])
    df["driver_id"] = df["driver_id"].astype(str)
    return df[["driver_id", "code", "name"]]


def get_drivers_jolpica(season: int, round_: int) -> pd.DataFrame:
    url = f"https://api.jolpi.ca/ergast/f1/{int(season)}/{int(round_)}/drivers.json?limit=1000"
    with urllib.request.urlopen(url) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    drivers = (
        data
        .get("MRData", {})
        .get("DriverTable", {})
        .get("Drivers", [])
    )
    rows = []
    for d in drivers:
        driver_id = str(d.get("driverId", ""))
        code = str(d.get("code", ""))
        name = str(d.get("givenName", "")) + " " + str(d.get("familyName", ""))
        rows.append({"driver_id": driver_id, "code": code, "name": name})
    df = pd.DataFrame(rows)
    if df.empty:
        return pd.DataFrame(columns=["driver_id", "code", "name"])
    df["driver_id"] = df["driver_id"].astype(str)
    return df[["driver_id", "code", "name"]]


def list_drivers(source: str, season: int, round_: int, session: str = "R") -> pd.DataFrame:
    if source == "fastf1":
        return get_drivers_fastf1(season, round_, session)
    if source == "jolpica":
        return get_drivers_jolpica(season, round_)
    raise ValueError("source inconnue")
