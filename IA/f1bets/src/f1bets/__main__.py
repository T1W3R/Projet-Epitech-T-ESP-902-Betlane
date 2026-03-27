"""
Point d’entrée : ``python -m f1bets fetch --season 2026``.
"""

from __future__ import annotations

import argparse
import logging
import sys

from f1bets.config import PROCESSED_DIR

logger = logging.getLogger(__name__)


def _cmd_fetch(args: argparse.Namespace) -> int:
    from f1bets.data.fetch_season import run_fetch_season

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    run_fetch_season(
        args.season,
        use_fastf1=not args.no_fastf1,
        write_standings=not args.no_standings,
    )
    if args.through == "train":
        from f1bets.data.clean import run as clean_run
        from f1bets.data.enrich import run as enrich_run
        from f1bets.data.features import run as features_run

        logger.info("Exécution clean → enrich → features")
        clean_run()
        enrich_run()
        features_run()
        print(
            f"Données à jour et {PROCESSED_DIR / 'train.parquet'} régénéré. "
            "Ré-entraîner les modèles, ex. :\n"
            "  python -m f1bets.modeling.train_lightgbm --target podium\n"
            "  python -m f1bets.modeling.train_xgboost --target top10"
        )
    else:
        print(
            "CSV raw mis à jour. Étapes suivantes :\n"
            "  python -m f1bets.pipeline.orchestrator clean\n"
            "  python -m f1bets.pipeline.orchestrator enrich\n"
            "  python -m f1bets.pipeline.orchestrator features\n"
            f"Ou en une fois : python -m f1bets fetch --season {args.season} --through train"
        )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m f1bets")
    sub = parser.add_subparsers(dest="command", required=True)

    p_fetch = sub.add_parser(
        "fetch",
        help="Met à jour data/raw pour une saison (Jolpica + FastF1 optionnel).",
    )
    p_fetch.add_argument("--season", type=int, required=True)
    p_fetch.add_argument(
        "--no-fastf1",
        action="store_true",
        help="Ne pas appeler FastF1 pour la météo (évite la dépendance lourde).",
    )
    p_fetch.add_argument(
        "--no-standings",
        action="store_true",
        help="Ne pas écrire standings_drivers_*.csv / standings_constructors_*.csv.",
    )
    p_fetch.add_argument(
        "--through",
        choices=("raw", "train"),
        default="raw",
        help="raw : uniquement CSV ; train : enchaîne clean, enrich, features → train.parquet.",
    )
    p_fetch.add_argument("-v", "--verbose", action="store_true")
    p_fetch.set_defaults(func=_cmd_fetch)

    args = parser.parse_args(argv)
    fn = getattr(args, "func", None)
    if fn is None:
        parser.print_help()
        return 2
    return int(fn(args))


if __name__ == "__main__":
    sys.exit(main())
