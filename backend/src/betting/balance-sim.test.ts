import { test } from "node:test";
import assert from "node:assert/strict";
import { totalScoreForBets, computePickRates } from "./scoring";
import type { RaceResultContext } from "./types";

const ctxA = (): RaceResultContext => ({
  winner_id: "D1",
  top10_ids: ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10"],
  extras: {
    fastest_lap_driver_id: "D2",
    constructors_winner_id: "T1",
    safety_car: false,
    virtual_safety_car: true,
    dnf_count: 2,
    dnf_ordered_driver_ids: ["D19", "D20"],
    first_crash_driver_id: "D19",
    last_classified_driver_id: "D18",
    penalty_driver_id: "D5",
    most_positions_gained_driver_id: "D4",
    full_classification: [
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "D8",
      "D9",
      "D10",
      "D11",
      "D12",
      "D13",
      "D14",
      "D15",
      "D16",
      "D17",
      "D18",
    ],
  },
});

const fullSlip = () => [
  { bet_type: "winner_exact" as const, prediction: "D1", joker: false, all_in: false, safe_bet: false },
  { bet_type: "podium_exact_order" as const, prediction: ["D1", "D2", "D3"], joker: false, all_in: false, safe_bet: false },
  { bet_type: "podium_any_order" as const, prediction: ["D3", "D1", "D2"], joker: false, all_in: false, safe_bet: false },
  { bet_type: "top3_driver" as const, prediction: "D2", joker: false, all_in: false, safe_bet: false },
  { bet_type: "top5_driver" as const, prediction: "D4", joker: false, all_in: false, safe_bet: false },
  { bet_type: "top10_driver" as const, prediction: "D10", joker: false, all_in: false, safe_bet: false },
  { bet_type: "fastest_lap" as const, prediction: "D2", joker: false, all_in: false, safe_bet: false },
  { bet_type: "team_winner" as const, prediction: "T1", joker: false, all_in: false, safe_bet: false },
  { bet_type: "number_of_dnfs_exact" as const, prediction: 2, joker: false, all_in: false, safe_bet: false },
  { bet_type: "number_of_dnfs_range" as const, prediction: { min: 1, max: 4 }, joker: false, all_in: false, safe_bet: false },
  { bet_type: "safety_car_yes_no" as const, prediction: false, joker: false, all_in: false, safe_bet: false },
  { bet_type: "virtual_safety_car" as const, prediction: true, joker: false, all_in: false, safe_bet: false },
  { bet_type: "first_dnf" as const, prediction: "D19", joker: false, all_in: false, safe_bet: false },
  { bet_type: "first_crash" as const, prediction: "D19", joker: false, all_in: false, safe_bet: false },
  { bet_type: "last_driver" as const, prediction: "D18", joker: false, all_in: false, safe_bet: false },
  { bet_type: "driver_penalty" as const, prediction: "D5", joker: false, all_in: false, safe_bet: false },
  { bet_type: "most_positions_gained" as const, prediction: "D4", joker: false, all_in: false, safe_bet: false },
];

test("full correct slip static scoring near target band", () => {
  const bets = fullSlip();
  const t = totalScoreForBets(bets, ctxA(), {});
  assert.ok(t >= 150 && t <= 200, `expected ~150–200, got ${t}`);
});

test("full correct slip with dynamic pick rates stays bounded", () => {
  const bets = fullSlip();
  const pr = computePickRates(bets);
  const t = totalScoreForBets(bets, ctxA(), { dynamicScoring: true, pickRates: pr });
  assert.ok(t >= 150 && t <= 400);
});
