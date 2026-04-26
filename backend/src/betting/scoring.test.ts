import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isCorrect,
  scoreSingleBet,
  dynamicMultiplier,
  computePickRates,
  pickRateKey,
  totalScoreForBets,
} from "./scoring";
import type { RaceResultContext } from "./types";

const baseCtx = (): RaceResultContext => ({
  winner_id: "VER",
  top10_ids: ["VER", "HAM", "LEC", "NOR", "PIA", "SAI", "RUS", "ALO", "STR", "GAS"],
  extras: {
    fastest_lap_driver_id: "HAM",
    constructors_winner_id: "RED_BULL",
    safety_car: true,
    virtual_safety_car: false,
    dnf_count: 3,
    dnf_ordered_driver_ids: ["BOT", "ZHO", "MAG"],
    first_crash_driver_id: "BOT",
    last_classified_driver_id: "GAS",
    penalty_driver_id: "LEC",
    most_positions_gained_driver_id: "NOR",
    full_classification: ["VER", "HAM", "LEC", "NOR", "PIA", "SAI", "RUS", "ALO", "STR", "GAS"],
  },
});

test("winner_exact correct", () => {
  assert.equal(isCorrect("winner_exact", "VER", baseCtx()), true);
  assert.equal(isCorrect("winner_exact", "HAM", baseCtx()), false);
});

test("podium_exact_order", () => {
  assert.equal(isCorrect("podium_exact_order", ["VER", "HAM", "LEC"], baseCtx()), true);
  assert.equal(isCorrect("podium_exact_order", ["HAM", "VER", "LEC"], baseCtx()), false);
});

test("podium_any_order", () => {
  assert.equal(isCorrect("podium_any_order", ["LEC", "VER", "HAM"], baseCtx()), true);
});

test("top5_driver", () => {
  assert.equal(isCorrect("top5_driver", "NOR", baseCtx()), true);
  assert.equal(isCorrect("top5_driver", "GAS", baseCtx()), false);
});

test("dynamicMultiplier bounds", () => {
  assert.equal(dynamicMultiplier(0.8), 1.2);
  assert.equal(dynamicMultiplier(0.2), 1.8);
  assert.equal(dynamicMultiplier(0), 2);
  assert.equal(dynamicMultiplier(1), 1);
  assert.equal(dynamicMultiplier(1.5), 1);
});

test("all_in wrong gives 0", () => {
  const r = scoreSingleBet("winner_exact", "HAM", baseCtx(), { joker: false, all_in: true, safe_bet: false });
  assert.equal(r.finalPoints, 0);
});

test("safe wrong gives 25 percent of base", () => {
  const r = scoreSingleBet(
    "winner_exact",
    "HAM",
    baseCtx(),
    { joker: false, all_in: false, safe_bet: true }
  );
  assert.equal(r.finalPoints, 7);
});

test("joker doubles correct", () => {
  const r = scoreSingleBet(
    "winner_exact",
    "VER",
    baseCtx(),
    { joker: true, all_in: false, safe_bet: false }
  );
  assert.equal(r.finalPoints, 60);
});

test("pick rates map", () => {
  const rows = [
    { bet_type: "winner_exact" as const, prediction: "VER" },
    { bet_type: "winner_exact" as const, prediction: "VER" },
    { bet_type: "winner_exact" as const, prediction: "HAM" },
  ];
  const m = computePickRates(rows);
  assert.equal(m.get(pickRateKey("winner_exact", "VER")), 2 / 3);
  assert.equal(m.get(pickRateKey("winner_exact", "HAM")), 1 / 3);
});

test("totalScoreForBets sample slip toward balance range", () => {
  const ctx = baseCtx();
  const bets = [
    { bet_type: "winner_exact" as const, prediction: "VER", joker: false, all_in: false, safe_bet: false },
    { bet_type: "podium_exact_order" as const, prediction: ["VER", "HAM", "LEC"], joker: false, all_in: false, safe_bet: false },
    { bet_type: "top5_driver" as const, prediction: "NOR", joker: false, all_in: false, safe_bet: false },
    { bet_type: "fastest_lap" as const, prediction: "HAM", joker: false, all_in: false, safe_bet: false },
    { bet_type: "number_of_dnfs_exact" as const, prediction: 3, joker: false, all_in: false, safe_bet: false },
    { bet_type: "first_dnf" as const, prediction: "BOT", joker: false, all_in: false, safe_bet: false },
  ];
  const pr = computePickRates(bets);
  const t = totalScoreForBets(bets, ctx, { dynamicScoring: false });
  assert.ok(t >= 100 && t <= 200, `total ${t}`);
  const td = totalScoreForBets(bets, ctx, { dynamicScoring: true, pickRates: pr });
  assert.ok(td >= t);
});
