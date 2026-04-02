#!/usr/bin/env python3
"""
Vérifie la présence des artefacts ML attendus en production (podium, top10, dnf).

Usage (depuis la racine du package f1bets, avec PYTHONPATH=src) :
  python scripts/verify_prod_models.py

Code de sortie : 0 si podium+top10 OK, 1 sinon.
"""
from __future__ import annotations

import sys
from datetime import datetime, timezone
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
_PKG_ROOT = _SCRIPT_DIR.parent
if (_PKG_ROOT / "src").is_dir():
    sys.path.insert(0, str(_PKG_ROOT / "src"))

from f1bets.config import ADVANCED_DIR  # noqa: E402


def _mtime_utc(p: Path) -> str:
    ts = p.stat().st_mtime
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()


def _check_target(target: str, *, required: bool) -> int:
    paths = [
        ADVANCED_DIR / target / "stacking" / "stack_cal.joblib",
        ADVANCED_DIR / target / "lgbm" / "lgbm_cal.joblib",
    ]
    print(f"\n[{target}] ADVANCED_DIR={ADVANCED_DIR.resolve()}")
    ok = False
    for p in paths:
        try:
            rel = p.relative_to(_PKG_ROOT)
        except ValueError:
            rel = p
        if p.exists():
            st = p.stat()
            print(
                f"  OK  {rel}  ({st.st_size} bytes, mtime_utc={_mtime_utc(p)})"
            )
            ok = True
            break
        print(f"  —   {p.name} absent ({p.parent})")
    if ok:
        return 0
    if required:
        print(f"  ERREUR: aucun modèle {target} trouvé (requis pour la prod).")
        return 1
    print(
        f"  AVERTISSEMENT: {target} absent (optionnel pour certaines routes).")
    return 0


def main() -> int:
    print("Vérification des modèles production (stacking > lgbm_cal)")
    rc = 0
    rc |= _check_target("podium", required=True)
    rc |= _check_target("top10", required=True)
    rc |= _check_target("dnf", required=False)
    if rc == 0:
        print("\nRésumé : podium + top10 présents — prêt pour chargement API.")
    else:
        print("\nRésumé : échec — entraîner ou copier les .joblib avant déploiement.")
    return rc


if __name__ == "__main__":
    sys.exit(main())
