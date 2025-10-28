import pandas as pd
from typing import Dict, Any
import json


def format_predict_request(season: int, round_: int, circuit_id: str,
                           qualifying_list: list[dict], rain: bool = False) -> Dict[str, Any]:
    entries = []

    driver_id_map = {
        "VER": "830", "HAM": "1", "LEC": "844", "NOR": "847",
        "SAI": "832", "RUS": "9", "RIC": "822", "GAS": "840",
        "ALO": "4", "ALB": "817", "OCO": "839", "PER": "815",
        "STR": "816", "TSU": "842", "HUL": "807", "MAG": "825",
        "BOT": "815", "ZHO": "842", "DEV": "858", "SAR": "857",
        "LAW": "849", "PIA": "850"
    }

    for qual in qualifying_list:
        driver_code = qual.get("code", "")
        driver_id = driver_id_map.get(driver_code, driver_code)
        qual_pos = int(qual.get("position", 0))

        entries.append({
            "driver_id": str(driver_id),
            "circuit_id": circuit_id,
            "grid": qual_pos,
            "qual_pos": qual_pos,
            "rain_bool": 1 if rain else 0
        })

    return {
        "season": season,
        "round": round_,
        "entries": entries
    }


def main():
    import argparse

    parser = argparse.ArgumentParser(
        description="Formater les qualifs pour prédiction")
    parser.add_argument("--season", type=int, required=True)
    parser.add_argument("--round", type=int, required=True)
    parser.add_argument("--circuit", type=str, required=True)
    parser.add_argument("--rain", action="store_true")
    parser.add_argument(
        "--json", type=str, help="JSON avec positions quali: [{\"code\":\"VER\",\"position\":1},...]")
    args = parser.parse_args()

    if args.json:
        qualifying_list = json.loads(args.json)
    else:
        print("Erreur: --json requis avec positions de qualification")
        return

    request_data = format_predict_request(
        args.season, args.round, args.circuit, qualifying_list, args.rain
    )

    print(json.dumps(request_data, indent=2))


if __name__ == "__main__":
    main()
