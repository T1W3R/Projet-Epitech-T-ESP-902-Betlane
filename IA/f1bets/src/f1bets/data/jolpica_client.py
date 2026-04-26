"""
Client HTTP pour l’API Jolpica (https://github.com/jolpica/jolpica-f1).

L’URL contient le segment historique « ergast » pour compatibilité JSON ; le service
hébergé est Jolpica (api.jolpi.ca), pas l’API Ergast décommissionnée.
"""

from __future__ import annotations

import logging
import random
import time
from typing import Any
from urllib.parse import urlencode

import pandas as pd
import requests

logger = logging.getLogger(__name__)

JOLPICA_BASE = "https://api.jolpi.ca/ergast/f1"


class JolpicaClient:
    def __init__(
        self,
        *,
        base_url: str = JOLPICA_BASE,
        max_retries: int = 5,
        backoff_base_s: float = 1.0,
        backoff_max_s: float = 30.0,
        request_delay_s: float = 0.35,
        timeout_s: float = 60.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.max_retries = max_retries
        self.backoff_base_s = backoff_base_s
        self.backoff_max_s = backoff_max_s
        self.request_delay_s = request_delay_s
        self.timeout_s = timeout_s
        self._session = requests.Session()
        self._session.headers.update(
            {"User-Agent": "f1bets/0.1 (data fetch; Jolpica API)"}
        )

    def build_url(self, path: str, params: dict[str, Any] | None = None) -> str:
        path = path.lstrip("/")
        url = f"{self.base_url}/{path}"
        if params:
            url = f"{url}?{urlencode(params)}"
        return url

    def get_json(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        url = self.build_url(path, params)
        last_err: Exception | None = None
        for attempt in range(self.max_retries):
            try:
                if self.request_delay_s > 0:
                    jitter = random.uniform(0, self.request_delay_s * 0.3)
                    time.sleep(self.request_delay_s + jitter)
                resp = self._session.get(url, timeout=self.timeout_s)
                if resp.status_code == 429 or 500 <= resp.status_code < 600:
                    raise requests.RequestException(
                        f"HTTP {resp.status_code}: {resp.text[:200]}"
                    )
                resp.raise_for_status()
                return resp.json()
            except (requests.RequestException, ValueError) as e:
                last_err = e
                wait = min(
                    self.backoff_max_s,
                    self.backoff_base_s * (2**attempt) +
                    random.uniform(0, 0.5),
                )
                logger.warning(
                    "Jolpica GET échec (tentative %s/%s) %s — attente %.1fs",
                    attempt + 1,
                    self.max_retries,
                    url,
                    wait,
                )
                time.sleep(wait)
        assert last_err is not None
        raise last_err

    def _get_json_or_none(self, path: str, *, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
        """GET JSON une fois ; None si 404 (évite la boucle de retries sur endpoints absents)."""
        url = self.build_url(path, params or {"limit": 1000})
        if self.request_delay_s > 0:
            jitter = random.uniform(0, self.request_delay_s * 0.3)
            time.sleep(self.request_delay_s + jitter)
        resp = self._session.get(url, timeout=self.timeout_s)
        if resp.status_code == 404:
            return None
        if resp.status_code == 429 or 500 <= resp.status_code < 600:
            return None
        try:
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError):
            return None

    def get_schedule(self, season: int) -> list[dict[str, Any]]:
        """Rounds du championnat : items {round, race, circuit_id}."""
        data = self.get_json(f"{int(season)}.json")
        races = (
            data.get("MRData", {})
            .get("RaceTable", {})
            .get("Races", [])
        )
        if isinstance(races, dict):
            races = [races]
        out: list[dict[str, Any]] = []
        for r in races:
            try:
                rnd = int(r.get("round", 0))
            except (TypeError, ValueError):
                continue
            name = str(r.get("raceName", "") or "")
            circ = r.get("Circuit", {}) or {}
            cid = str(circ.get("circuitId", "") or "")
            out.append({"round": rnd, "race": name, "circuit_id": cid})
        return sorted(out, key=lambda x: x["round"])

    def get_drivers(self, season: int, round_: int) -> pd.DataFrame:
        """Pilotes inscrits au GP : driver_id, constructor_id."""
        data = self.get_json(f"{int(season)}/{int(round_)}/drivers.json")
        drivers = (
            data.get("MRData", {})
            .get("DriverTable", {})
            .get("Drivers", [])
        )
        if isinstance(drivers, dict):
            drivers = [drivers]
        rows: list[dict[str, str]] = []
        for d in drivers:
            did = str(d.get("driverId", "") or "")
            if not did:
                continue
            cons = d.get("Constructor", {}) or {}
            cid = str(cons.get("constructorId", "") or "")
            rows.append({"driver_id": did, "constructor_id": cid})
        df = pd.DataFrame(rows)
        if df.empty:
            return pd.DataFrame(columns=["driver_id", "constructor_id"])
        return df

    def _sprint_results_empty(self) -> pd.DataFrame:
        return pd.DataFrame(
            columns=[
                "driver_id",
                "constructor_id",
                "grid",
                "position",
                "points",
                "status",
                "rank",
                "season",
                "round",
                "session_type",
            ]
        )

    def get_sprint_results(self, season: int, round_: int) -> pd.DataFrame:
        """Résultats sprint : Jolpica expose ``SprintResults`` sous ``{season}/{round}/sprint.json``."""
        empty = self._sprint_results_empty()
        data = self._get_json_or_none(
            f"{int(season)}/{int(round_)}/sprint.json")
        if data is None:
            return empty
        races = (
            data.get("MRData", {})
            .get("RaceTable", {})
            .get("Races", [])
        )
        if isinstance(races, dict):
            races = [races]
        rows: list[dict[str, Any]] = []
        for race in races:
            for res in race.get("SprintResults") or []:
                drv = res.get("Driver") or {}
                cons = res.get("Constructor") or {}
                fl = res.get("FastestLap") or {}
                rank = fl.get("rank") if isinstance(fl, dict) else None
                rows.append(
                    {
                        "driver_id": str(drv.get("driverId", "") or ""),
                        "constructor_id": str(cons.get("constructorId", "") or ""),
                        "grid": res.get("grid", ""),
                        "position": res.get("position", ""),
                        "points": res.get("points", ""),
                        "status": res.get("status", ""),
                        "rank": rank,
                        "season": int(season),
                        "round": int(round_),
                        "session_type": "sprint",
                    }
                )
        if not rows:
            return empty
        return pd.DataFrame(rows)

    def _sprint_qualifying_empty(self) -> pd.DataFrame:
        return pd.DataFrame(
            columns=[
                "driver_id",
                "sq1",
                "sq2",
                "sq3",
                "sq_pos",
                "season",
                "round",
                "session_type",
            ]
        )

    def get_sprint_qualifying(self, season: int, round_: int) -> pd.DataFrame:
        """
        Qualification sprint (SQ / shootout). L’API ergast/Jolpica ne fournit pas encore
        d’endpoint stable documenté pour toutes les saisons : retourne un DataFrame vide
        si aucune variante ne répond 200 avec des résultats.
        """
        empty = self._sprint_qualifying_empty()
        s, r = int(season), int(round_)
        candidates = [
            f"{s}/{r}/sprint/shootout.json",
            f"{s}/{r}/sprintshootout.json",
            f"{s}/{r}/sprintqualifying.json",
        ]
        for path in candidates:
            data = self._get_json_or_none(path)
            if data is None:
                continue
            rt = data.get("MRData", {}).get("RaceTable") or {}
            races = rt.get("Races") or []
            if isinstance(races, dict):
                races = [races]
            rows: list[dict[str, Any]] = []
            for race in races:
                blob: list[Any] | None = None
                for key in (
                    "ShootoutResults",
                    "SprintQualifyingResults",
                    "QualifyingResults",
                ):
                    v = race.get(key)
                    if v:
                        if isinstance(v, dict):
                            blob = [v]
                        elif isinstance(v, list):
                            blob = v
                        else:
                            blob = list(v)
                        break
                for qr in blob or []:
                    drv = qr.get("Driver") or {}
                    did = str(drv.get("driverId", "") or "")
                    if not did:
                        continue
                    rows.append(
                        {
                            "driver_id": did,
                            "sq1": qr.get("SQ1") or qr.get("Q1", ""),
                            "sq2": qr.get("SQ2") or qr.get("Q2", ""),
                            "sq3": qr.get("SQ3") or qr.get("Q3", ""),
                            "sq_pos": qr.get("position", ""),
                            "season": s,
                            "round": r,
                            "session_type": "sprint_qualifying",
                        }
                    )
            if rows:
                return pd.DataFrame(rows)
        return empty
