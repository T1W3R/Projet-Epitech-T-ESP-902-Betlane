from typing import Optional


def parse_lap_time_to_seconds(value: Optional[str]) -> float:
    if value is None:
        return float("nan")
    s = str(value).strip()
    if s == "" or s.lower() in {"nan", "none", "null", "na", "n/a"} or s == "\\N":
        return float("nan")
    if ":" in s:
        parts = s.split(":")
        try:
            if len(parts) == 2:
                minutes = float(parts[0])
                seconds = float(parts[1])
                return minutes * 60.0 + seconds
            if len(parts) == 3:
                hours = float(parts[0])
                minutes = float(parts[1])
                seconds = float(parts[2])
                return hours * 3600.0 + minutes * 60.0 + seconds
        except Exception:
            return float("nan")
    try:
        return float(s)
    except Exception:
        return float("nan")
