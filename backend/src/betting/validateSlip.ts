import { BET_TYPES, type BetType, type BetlaneBetInput } from "./types";

const STAGES = new Set(["sprint_qualifying", "sprint", "qualifying", "race"]);

export function validateStage(stage: string): boolean {
  return STAGES.has(stage);
}

function validPrediction(betType: BetType, prediction: unknown): boolean {
  switch (betType) {
    case "winner_exact":
    case "top3_driver":
    case "top5_driver":
    case "top10_driver":
    case "fastest_lap":
    case "team_winner":
    case "first_dnf":
    case "first_crash":
    case "last_driver":
    case "driver_penalty":
    case "most_positions_gained":
      return typeof prediction === "string" && prediction.length > 0;
    case "podium_exact_order":
    case "podium_any_order":
      return (
        Array.isArray(prediction) &&
        prediction.length === 3 &&
        prediction.every((x) => typeof x === "string" && x.length > 0)
      );
    case "number_of_dnfs_exact":
      return typeof prediction === "number" && Number.isFinite(prediction) && prediction >= 0;
    case "number_of_dnfs_range": {
      if (!prediction || typeof prediction !== "object" || Array.isArray(prediction)) return false;
      const p = prediction as { min?: unknown; max?: unknown };
      const lo = typeof p.min === "number" ? p.min : Number(p.min);
      const hi = typeof p.max === "number" ? p.max : Number(p.max);
      return Number.isFinite(lo) && Number.isFinite(hi) && lo <= hi && lo >= 0;
    }
    case "safety_car_yes_no":
    case "virtual_safety_car":
      return (
        typeof prediction === "boolean" ||
        prediction === "yes" ||
        prediction === "no" ||
        prediction === "true" ||
        prediction === "false"
      );
    default:
      return false;
  }
}

export function validateBetlaneItem(b: BetlaneBetInput): string | null {
  if (!BET_TYPES.includes(b.bet_type)) return "invalid bet_type";
  const mods = (b.joker ? 1 : 0) + (b.all_in ? 1 : 0) + (b.safe_bet ? 1 : 0);
  if (mods > 1) return "at most one of joker, all_in, safe_bet";
  if (!validPrediction(b.bet_type, b.prediction)) return "invalid prediction for bet_type";
  return null;
}

export function parseRaceExtras(raw: unknown): Record<string, unknown> {
  if (raw === null || raw === undefined) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  return {};
}
