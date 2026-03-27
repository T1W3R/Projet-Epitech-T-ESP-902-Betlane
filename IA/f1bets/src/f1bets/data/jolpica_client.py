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
                    self.backoff_base_s * (2**attempt) + random.uniform(0, 0.5),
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
