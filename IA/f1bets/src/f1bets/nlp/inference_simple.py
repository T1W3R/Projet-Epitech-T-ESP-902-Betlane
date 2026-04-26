from __future__ import annotations

import ast
import re
from typing import Any


def _f(d: dict[str, Any], key: str, default: float = 0.0) -> float:
    try:
        return float(d.get(key, default))
    except (TypeError, ValueError):
        return default


def _advanced(d: dict[str, Any]) -> float:
    rs = d.get("recommendation_scores") or {}
    if not isinstance(rs, dict):
        return 0.0
    try:
        return float(rs.get("advanced", 0))
    except (TypeError, ValueError):
        return 0.0


def _brief_slices(
    drivers: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    top_podium = sorted(drivers, key=lambda d: _f(
        d, "podium_prob"), reverse=True)[:5]
    risks = sorted(drivers, key=lambda d: _f(d, "dnf_prob"), reverse=True)[:3]
    opp = sorted(drivers, key=lambda d: _advanced(d), reverse=True)[:3]
    return top_podium, risks, opp


def _summarize_drivers_prose(
    drivers: list[dict[str, Any]],
    *,
    gp_preamble: str | None = None,
) -> str:
    """2–4 phrases FR à partir d'une liste style bundle `drivers`."""
    if not drivers:
        return "Aucune prédiction pilote exploitable."

    top_podium, risks, opp = _brief_slices(drivers)
    top3p = top_podium[:3]
    tw = sorted(drivers, key=lambda d: _f(d, "win_prob"), reverse=True)[:3]
    names_podium = ", ".join(
        f"{d.get('name', '?')} ({_f(d, 'podium_prob'):.0%})" for d in top3p
    )
    parts: list[str] = []
    if gp_preamble:
        parts.append(gp_preamble.strip())
    win_bits = (
        ", ".join(
            f"{d.get('name', '?')} ({_f(d, 'win_prob'):.0%})" for d in tw
        )
        if tw and _f(tw[0], "win_prob") > 0
        else ""
    )
    if win_bits:
        parts.append(
            f"Pour la victoire, le modèle souligne {win_bits} ; "
            f"pour le podium, {names_podium}."
        )
    else:
        parts.append(
            f"Les probabilités podium du modèle placent en tête {names_podium}."
        )
    r0, r1, r2 = risks[0], risks[1] if len(
        risks) > 1 else None, risks[2] if len(risks) > 2 else None
    if _f(r0, "dnf_prob") > 0.01:
        risk_bits = [f"{r0.get('name', '?')} ({_f(r0, 'dnf_prob'):.0%})"]
        if r1 is not None and _f(r1, "dnf_prob") > 0.01:
            risk_bits.append(
                f"{r1.get('name', '?')} ({_f(r1, 'dnf_prob'):.0%})")
        if r2 is not None and _f(r2, "dnf_prob") > 0.01:
            risk_bits.append(
                f"{r2.get('name', '?')} ({_f(r2, 'dnf_prob'):.0%})")
        parts.append(
            "Le risque d'abandon modélisé est plus marqué pour "
            + ", ".join(risk_bits)
            + "."
        )
    o0, o1, o2 = opp[0], opp[1] if len(
        opp) > 1 else None, opp[2] if len(opp) > 2 else None
    if _advanced(o0) > 0:
        val_bits = [f"{o0.get('name', '?')} ({_advanced(o0):.2f})"]
        if o1 is not None:
            val_bits.append(f"{o1.get('name', '?')} ({_advanced(o1):.2f})")
        if o2 is not None:
            val_bits.append(f"{o2.get('name', '?')} ({_advanced(o2):.2f})")
        parts.append(
            "Côté valeur relative (score advanced), ressortent surtout "
            + ", ".join(val_bits)
            + "."
        )

    return " ".join(parts)


def _parse_top_list(context: str) -> list[str] | None:
    m = re.search(r"Top:\s*(\[[^\]]*\])", context, re.DOTALL)
    if not m:
        return None
    try:
        raw = ast.literal_eval(m.group(1))
    except (SyntaxError, ValueError):
        return None
    if not isinstance(raw, list):
        return None
    return [str(x).strip() for x in raw if str(x).strip()]


def _parse_favoris_line(context: str) -> list[str] | None:
    idx = context.find("Favoris:")
    if idx < 0:
        return None
    chunk = context[idx + len("Favoris:"):].strip()
    if "\n\n" in chunk:
        chunk = chunk.split("\n\n", 1)[0].strip()
    else:
        chunk = chunk.split("\n", 1)[0].strip()
    if not chunk:
        return None
    # "Name (Team), Name (Team)" -> take segments split by comma, trim
    segments = [s.strip() for s in chunk.split(",") if s.strip()]
    if not segments:
        return None
    # Keep "Name (Team)" or single token as display label
    return segments


def _parse_suggest_narrative_block(context: str) -> dict[str, Any] | None:
    pilot_m = re.search(r"Pilote:\s*([^\n]+)", context)
    if not pilot_m:
        return None
    pilot = pilot_m.group(1).strip()
    podium_m = re.search(
        r"Probabilité de podium\s*:\s*([\d.]+)\s*%", context, re.IGNORECASE
    )
    top10_m = re.search(
        r"Probabilité Top 10\s*:\s*([\d.]+)\s*%", context, re.IGNORECASE
    )
    sent_m = re.search(
        r"Sentiment public actuel:\s*([^\s(]+)\s*\(score:\s*([\d.]+)/1\.0\)",
        context,
        re.IGNORECASE,
    )
    out: dict[str, Any] = {"pilot": pilot}
    if podium_m:
        out["podium_pct"] = float(podium_m.group(1))
    if top10_m:
        out["top10_pct"] = float(top10_m.group(1))
    if sent_m:
        out["sentiment_label"] = sent_m.group(1).strip()
        out["sentiment_score"] = float(sent_m.group(2))
    return out


def _narrative_from_names(
    names: list[str],
    *,
    season_round_hint: str | None = None,
) -> str:
    if not names:
        return "Peu d'informations exploitables sur les favoris dans ce contexte."
    head = ", ".join(names[:3])
    extra = ""
    if len(names) > 3:
        extra = f" On note aussi {', '.join(names[3:5])}"
        if len(names) > 5:
            extra += ", etc."
        extra += "."
    lead = (
        f"{season_round_hint} " if season_round_hint else ""
    ) + (
        f"Les modèles mettent en avant {head} parmi les favoris pour ce Grand Prix."
    )
    return lead + extra


def _narrative_from_parsed_pilot(parsed: dict[str, Any]) -> str:
    pilot = parsed["pilot"]
    bits = [f"Pour {pilot},"]
    if "podium_pct" in parsed:
        bits.append(
            f"la probabilité de podium estimée est de {parsed['podium_pct']:.1f} %."
        )
    if "top10_pct" in parsed:
        bits.append(
            f"Le top 10 est à {parsed['top10_pct']:.1f} % selon le modèle.")
    if "sentiment_label" in parsed:
        bits.append(
            f"Le sentiment public est {parsed['sentiment_label']} "
            f"(score {parsed['sentiment_score']:.2f})."
        )
    if len(bits) == 1:
        bits.append(
            "combinez prudence et cotes : sans stats ML détaillées, restez mesuré sur l'enjeu."
        )
    else:
        bits.append(
            "Arbitrer entre ces signaux (stats vs opinion) reste la clé du pari."
        )
    return " ".join(bits)


def _generic_fallback(context: str, max_length: int) -> str:
    snippet = context.strip().replace("\n", " ")
    if len(snippet) > max(80, max_length - 120):
        snippet = snippet[: max(80, max_length - 123)] + "…"
    return (
        "Synthèse automatique (fallback) : les signaux disponibles sont hétérogènes. "
        f"Extrait du contexte : {snippet}"
    )


class F1NarrativeGenerator:
    def __init__(self) -> None:
        self.model_loaded = False

    def generate_narrative(self, context: str, max_length: int = 512) -> str:
        if not context or not context.strip():
            return "Contexte vide : aucune analyse narrative possible."

        parsed_pilot = _parse_suggest_narrative_block(context)
        if parsed_pilot is not None:
            text = _narrative_from_parsed_pilot(parsed_pilot)
            return text[:max_length] if len(text) > max_length else text

        top_names = _parse_top_list(context)
        if top_names:
            gp_m = re.search(
                r"GP\s+(\d{4})\s*R\s*(\d+)", context, re.IGNORECASE
            )
            hint = None
            if gp_m:
                hint = f"GP {gp_m.group(1)} manche {gp_m.group(2)} —"
            text = _narrative_from_names(top_names, season_round_hint=hint)
            return text[:max_length] if len(text) > max_length else text

        favoris = _parse_favoris_line(context)
        if favoris:
            # Extraire noms avant parenthèse pour lisibilité
            clean = []
            for seg in favoris:
                m = re.match(r"^([^(]+?)\s*\(", seg)
                clean.append(m.group(1).strip() if m else seg)
            season_m = re.search(r"\b(19|20)\d{2}\b", context)
            hint = f"Saison {season_m.group(0)} —" if season_m else None
            text = _narrative_from_names(clean, season_round_hint=hint)
            return text[:max_length] if len(text) > max_length else text

        text = _generic_fallback(context, max_length)
        return text[:max_length] if len(text) > max_length else text

    def analyze_race(
        self, season: int, round_: int, predictions: dict[str, Any]
    ) -> str:
        drivers = predictions.get("drivers") or []
        preamble = f"Grand Prix saison {season}, manche {round_}."
        if drivers:
            return _summarize_drivers_prose(drivers, gp_preamble=preamble)
        top3 = predictions.get("top3") or []
        if top3:
            ctx = f"{preamble} Top (ids ou codes) : {top3!r}."
            return self.generate_narrative(ctx)
        return self.generate_narrative(
            f"{preamble} Aucune liste de pilotes ni top3 fourni."
        )

    def generate_race_brief(self, predictions: dict[str, Any]) -> str:
        drivers = predictions.get("drivers") or []
        season = predictions.get("season", "")
        rnd = predictions.get("round", "")
        if not drivers:
            return f"GP {season} manche {rnd} : pas de prédictions pilotes fournies."
        top_podium, risks, opp = _brief_slices(drivers)
        top = top_podium[:5]
        lines = [
            f"### Synthèse GP {season} / R{rnd}",
            "**Favoris podium (probas modèle)** : "
            + ", ".join(
                f"{d.get('name')} ({_f(d, 'podium_prob'):.0%})" for d in top[:3]
            ),
        ]
        lines.append(
            "**Risque DNF** : "
            + ", ".join(f"{d.get('name')} ({_f(d, 'dnf_prob'):.0%})" for d in risks)
        )
        lines.append(
            "**Valeur (score advanced)** : "
            + ", ".join(
                f"{d.get('name')} ({_advanced(d):.2f})" for d in opp
            )
        )
        return "\n".join(lines)
