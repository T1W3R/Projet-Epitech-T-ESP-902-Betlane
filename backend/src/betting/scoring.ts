import type { BetType, RaceResultContext } from "./types";
import { BASE_POINTS } from "./types";

export function stablePredictionKey(prediction: unknown): string {
  return stableStringify(prediction);
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((x) => stableStringify(x)).join(",")}]`;
  }
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(",")}}`;
}

export function pickRateKey(betType: BetType, prediction: unknown): string {
  return `${betType}|${stablePredictionKey(prediction)}`;
}

export function computePickRates(
  rows: { bet_type: BetType; prediction: unknown }[]
): Map<string, number> {
  const byType = new Map<BetType, number>();
  const byKey = new Map<string, number>();
  for (const r of rows) {
    byType.set(r.bet_type, (byType.get(r.bet_type) ?? 0) + 1);
    const k = pickRateKey(r.bet_type, r.prediction);
    byKey.set(k, (byKey.get(k) ?? 0) + 1);
  }
  const out = new Map<string, number>();
  for (const [k, same] of byKey) {
    const sep = k.indexOf("|");
    const bt = (sep >= 0 ? k.slice(0, sep) : k) as BetType;
    const total = byType.get(bt) ?? 1;
    out.set(k, same / total);
  }
  return out;
}

function asStringArray(top10: unknown): string[] {
  if (!Array.isArray(top10)) return [];
  return top10.map((x) => String(x));
}

function classification(ctx: RaceResultContext): string[] {
  const full = ctx.extras.full_classification;
  if (Array.isArray(full) && full.length > 0) {
    return full.map((x) => String(x));
  }
  return asStringArray(ctx.top10_ids);
}

function driverInPosRange(ctx: RaceResultContext, driverId: string, first: number, last: number): boolean {
  const grid = classification(ctx);
  if (grid.length === 0) return false;
  const idx = grid.findIndex((d) => d === driverId);
  if (idx < 0) return false;
  return idx >= first && idx <= last;
}

function toBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  if (v === "yes" || v === "true" || v === 1) return true;
  if (v === "no" || v === "false" || v === 0) return false;
  return null;
}

export function isCorrect(betType: BetType, prediction: unknown, ctx: RaceResultContext): boolean {
  const cls = classification(ctx);
  const ex = ctx.extras;

  switch (betType) {
    case "winner_exact":
      return typeof prediction === "string" && prediction === (ctx.winner_id ?? "");
    case "podium_exact_order": {
      if (!Array.isArray(prediction) || prediction.length < 3 || cls.length < 3) return false;
      for (let i = 0; i < 3; i++) {
        if (String(prediction[i]) !== cls[i]) return false;
      }
      return true;
    }
    case "podium_any_order": {
      if (!Array.isArray(prediction) || prediction.length < 3 || cls.length < 3) return false;
      const want = new Set(prediction.slice(0, 3).map((x) => String(x)));
      const got = new Set(cls.slice(0, 3));
      if (want.size !== 3) return false;
      if (got.size !== 3) return false;
      for (const d of want) {
        if (!got.has(d)) return false;
      }
      return true;
    }
    case "top3_driver":
      return typeof prediction === "string" && driverInPosRange(ctx, prediction, 0, 2);
    case "top5_driver":
      return typeof prediction === "string" && driverInPosRange(ctx, prediction, 0, 4);
    case "top10_driver":
      return typeof prediction === "string" && driverInPosRange(ctx, prediction, 0, 9);
    case "fastest_lap":
      return (
        typeof prediction === "string" &&
        !!ex.fastest_lap_driver_id &&
        prediction === ex.fastest_lap_driver_id
      );
    case "team_winner":
      return (
        typeof prediction === "string" &&
        !!ex.constructors_winner_id &&
        prediction === ex.constructors_winner_id
      );
    case "number_of_dnfs_exact": {
      const n = typeof prediction === "number" ? prediction : Number(prediction);
      return Number.isFinite(n) && ex.dnf_count === n;
    }
    case "number_of_dnfs_range": {
      if (!prediction || typeof prediction !== "object" || Array.isArray(prediction)) return false;
      const p = prediction as { min?: unknown; max?: unknown };
      const lo = typeof p.min === "number" ? p.min : Number(p.min);
      const hi = typeof p.max === "number" ? p.max : Number(p.max);
      const c = ex.dnf_count;
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || c === null || c === undefined) return false;
      return c >= lo && c <= hi;
    }
    case "safety_car_yes_no": {
      const b = toBool(prediction);
      if (b === null || ex.safety_car === null || ex.safety_car === undefined) return false;
      return b === ex.safety_car;
    }
    case "virtual_safety_car": {
      const b = toBool(prediction);
      if (b === null || ex.virtual_safety_car === null || ex.virtual_safety_car === undefined) return false;
      return b === ex.virtual_safety_car;
    }
    case "first_dnf": {
      const first = ex.dnf_ordered_driver_ids?.[0];
      return typeof prediction === "string" && !!first && prediction === first;
    }
    case "first_crash":
      return (
        typeof prediction === "string" &&
        !!ex.first_crash_driver_id &&
        prediction === ex.first_crash_driver_id
      );
    case "last_driver":
      return (
        typeof prediction === "string" &&
        !!ex.last_classified_driver_id &&
        prediction === ex.last_classified_driver_id
      );
    case "driver_penalty":
      return (
        typeof prediction === "string" &&
        !!ex.penalty_driver_id &&
        prediction === ex.penalty_driver_id
      );
    case "most_positions_gained":
      return (
        typeof prediction === "string" &&
        !!ex.most_positions_gained_driver_id &&
        prediction === ex.most_positions_gained_driver_id
      );
    default:
      return false;
  }
}

export type ScoreOptions = {
  dynamicScoring?: boolean;
  pickRate?: number;
};

export function dynamicMultiplier(pickRate: number): number {
  let m = 1 + (1 - pickRate);
  if (m < 1) m = 1;
  if (m > 2) m = 2;
  return m;
}

export function scoreSingleBet(
  betType: BetType,
  prediction: unknown,
  ctx: RaceResultContext,
  flags: { joker: boolean; all_in: boolean; safe_bet: boolean },
  opts: ScoreOptions = {}
): { correct: boolean; basePoints: number; finalPoints: number; pickRateSnapshot: number | null } {
  const baseTable = BASE_POINTS[betType];
  const correct = isCorrect(betType, prediction, ctx);

  if (flags.all_in && !correct) {
    return { correct: false, basePoints: 0, finalPoints: 0, pickRateSnapshot: opts.pickRate ?? null };
  }

  if (!correct) {
    if (flags.safe_bet) {
      const refund = Math.floor(baseTable * 0.25);
      return {
        correct: false,
        basePoints: 0,
        finalPoints: refund,
        pickRateSnapshot: opts.pickRate ?? null,
      };
    }
    return { correct: false, basePoints: 0, finalPoints: 0, pickRateSnapshot: opts.pickRate ?? null };
  }

  let score = baseTable;
  const pr = opts.pickRate;
  let pickSnap: number | null = pr ?? null;
  if (opts.dynamicScoring && pr !== undefined && pr >= 0 && pr <= 1) {
    score *= dynamicMultiplier(pr);
  }

  if (flags.safe_bet) {
    score *= 0.5;
  }

  if (flags.joker) {
    score *= 2;
  }

  if (flags.all_in) {
    score *= 3;
  }

  return {
    correct: true,
    basePoints: baseTable,
    finalPoints: Math.floor(score),
    pickRateSnapshot: pickSnap,
  };
}

export function totalScoreForBets(
  bets: Array<{
    bet_type: BetType;
    prediction: unknown;
    joker: boolean;
    all_in: boolean;
    safe_bet: boolean;
  }>,
  ctx: RaceResultContext,
  opts: { dynamicScoring?: boolean; pickRates?: Map<string, number> } = {}
): number {
  let sum = 0;
  for (const b of bets) {
    const key = pickRateKey(b.bet_type, b.prediction);
    const pr = opts.pickRates?.get(key);
    const r = scoreSingleBet(
      b.bet_type,
      b.prediction,
      ctx,
      { joker: b.joker, all_in: b.all_in, safe_bet: b.safe_bet },
      { dynamicScoring: opts.dynamicScoring, pickRate: pr }
    );
    sum += r.finalPoints;
  }
  return sum;
}
