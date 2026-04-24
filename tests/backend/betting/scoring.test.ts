import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isCorrect,
  scoreSingleBet,
  stablePredictionKey,
  pickRateKey,
} from "../../../backend/src/betting/scoring";
import type { RaceResultContext } from "../../../backend/src/betting/types";

// ─── Contextes de test ────────────────────────────────────────────────────────

/** Contexte complet avec full_classification */
const ctx = (): RaceResultContext => ({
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
    last_classified_driver_id: "ALB",
    penalty_driver_id: "LEC",
    most_positions_gained_driver_id: "NOR",
    full_classification: [
      "VER","HAM","LEC","NOR","PIA","SAI","RUS","ALO","STR","GAS",
      "PER","ALB","BOT","TSU","MAG","ZHO","OCO","DEV","SAR","HUL",
    ],
  },
});

/** Contexte sans full_classification → fallback sur top10_ids */
const ctxNoFull = (): RaceResultContext => ({
  winner_id: "VER",
  top10_ids: ["VER", "HAM", "LEC", "NOR", "PIA", "SAI", "RUS", "ALO", "STR", "GAS"],
  extras: {
    fastest_lap_driver_id: "HAM",
    constructors_winner_id: "RED_BULL",
    safety_car: false,
    virtual_safety_car: true,
    dnf_count: 1,
    dnf_ordered_driver_ids: ["BOT"],
    first_crash_driver_id: "BOT",
    last_classified_driver_id: "GAS",
    penalty_driver_id: "LEC",
    most_positions_gained_driver_id: "NOR",
    full_classification: null,
  },
});

/** Contexte où top10_ids n'est pas un tableau */
const ctxBadTop10 = (): RaceResultContext => ({
  winner_id: "VER",
  top10_ids: null as unknown as string[],
  extras: { full_classification: null },
});

// ─── classification fallback ──────────────────────────────────────────────────

test("isCorrect utilise top10_ids si full_classification est null", () => {
  // VER est en position 0 du top10_ids donc top3 correct
  assert.equal(isCorrect("top3_driver", "VER", ctxNoFull()), true);
  assert.equal(isCorrect("top3_driver", "GAS", ctxNoFull()), false);
});

test("isCorrect retourne false si top10_ids n'est pas un tableau", () => {
  assert.equal(isCorrect("top3_driver", "VER", ctxBadTop10()), false);
  assert.equal(isCorrect("winner_exact", "VER", ctxBadTop10()), true); // winner_exact ne dépend pas de classification
});

// ─── isCorrect — tous les types restants ─────────────────────────────────────

test("top3_driver : correct (position 0-2)", () => {
  assert.equal(isCorrect("top3_driver", "VER", ctx()), true);
  assert.equal(isCorrect("top3_driver", "HAM", ctx()), true);
  assert.equal(isCorrect("top3_driver", "LEC", ctx()), true);
  assert.equal(isCorrect("top3_driver", "NOR", ctx()), false); // pos 3
});

test("top10_driver : correct (position 0-9)", () => {
  assert.equal(isCorrect("top10_driver", "GAS", ctx()), true);  // pos 9
  assert.equal(isCorrect("top10_driver", "PER", ctx()), false); // pos 10
});

test("fastest_lap : correct et incorrect", () => {
  assert.equal(isCorrect("fastest_lap", "HAM", ctx()), true);
  assert.equal(isCorrect("fastest_lap", "VER", ctx()), false);
});

test("fastest_lap : false si fastest_lap_driver_id est null", () => {
  const c = ctx();
  c.extras.fastest_lap_driver_id = null;
  assert.equal(isCorrect("fastest_lap", "HAM", c), false);
});

test("team_winner : correct et incorrect", () => {
  assert.equal(isCorrect("team_winner", "RED_BULL", ctx()), true);
  assert.equal(isCorrect("team_winner", "MERCEDES", ctx()), false);
});

test("number_of_dnfs_exact : correct et incorrect", () => {
  assert.equal(isCorrect("number_of_dnfs_exact", 3, ctx()), true);
  assert.equal(isCorrect("number_of_dnfs_exact", 2, ctx()), false);
  assert.equal(isCorrect("number_of_dnfs_exact", "3", ctx()), true); // coerce string
});

test("number_of_dnfs_exact : false si dnf_count est null", () => {
  const c = ctx();
  c.extras.dnf_count = null;
  assert.equal(isCorrect("number_of_dnfs_exact", 0, c), false);
});

test("number_of_dnfs_range : correct (3 dans [2,4])", () => {
  assert.equal(isCorrect("number_of_dnfs_range", { min: 2, max: 4 }, ctx()), true);
  assert.equal(isCorrect("number_of_dnfs_range", { min: 4, max: 6 }, ctx()), false);
});

test("number_of_dnfs_range : false pour prédiction invalide", () => {
  assert.equal(isCorrect("number_of_dnfs_range", null, ctx()), false);
  assert.equal(isCorrect("number_of_dnfs_range", [1, 4], ctx()), false);
  assert.equal(isCorrect("number_of_dnfs_range", { min: "a", max: "b" }, ctx()), false);
});

test("number_of_dnfs_range : false si dnf_count est null", () => {
  const c = ctx();
  c.extras.dnf_count = null;
  assert.equal(isCorrect("number_of_dnfs_range", { min: 0, max: 5 }, c), false);
});

test("safety_car_yes_no : correct (true/false et string)", () => {
  assert.equal(isCorrect("safety_car_yes_no", true, ctx()), true);   // safety_car = true
  assert.equal(isCorrect("safety_car_yes_no", false, ctx()), false);
  assert.equal(isCorrect("safety_car_yes_no", "yes", ctx()), true);
  assert.equal(isCorrect("safety_car_yes_no", "no", ctx()), false);
});

test("safety_car_yes_no : false si safety_car est null", () => {
  const c = ctx();
  c.extras.safety_car = null;
  assert.equal(isCorrect("safety_car_yes_no", true, c), false);
});

test("safety_car_yes_no : false si prédiction invalide", () => {
  assert.equal(isCorrect("safety_car_yes_no", "maybe", ctx()), false);
  assert.equal(isCorrect("safety_car_yes_no", 42, ctx()), false);
});

test("virtual_safety_car : correct (false)", () => {
  assert.equal(isCorrect("virtual_safety_car", false, ctx()), true);  // vsc = false
  assert.equal(isCorrect("virtual_safety_car", true, ctx()), false);
  assert.equal(isCorrect("virtual_safety_car", "false", ctx()), true);
});

test("first_dnf : correct et incorrect", () => {
  assert.equal(isCorrect("first_dnf", "BOT", ctx()), true);
  assert.equal(isCorrect("first_dnf", "ZHO", ctx()), false);
});

test("first_dnf : false si dnf_ordered_driver_ids est vide", () => {
  const c = ctx();
  c.extras.dnf_ordered_driver_ids = [];
  assert.equal(isCorrect("first_dnf", "BOT", c), false);
});

test("first_crash : correct et incorrect", () => {
  assert.equal(isCorrect("first_crash", "BOT", ctx()), true);
  assert.equal(isCorrect("first_crash", "HAM", ctx()), false);
});

test("last_driver : correct et incorrect", () => {
  assert.equal(isCorrect("last_driver", "ALB", ctx()), true);
  assert.equal(isCorrect("last_driver", "HUL", ctx()), false);
});

test("driver_penalty : correct et incorrect", () => {
  assert.equal(isCorrect("driver_penalty", "LEC", ctx()), true);
  assert.equal(isCorrect("driver_penalty", "VER", ctx()), false);
});

test("most_positions_gained : correct et incorrect", () => {
  assert.equal(isCorrect("most_positions_gained", "NOR", ctx()), true);
  assert.equal(isCorrect("most_positions_gained", "HAM", ctx()), false);
});

test("podium_any_order : false si doublon dans la prédiction (want.size != 3)", () => {
  // prédiction avec doublon → want.size < 3
  assert.equal(isCorrect("podium_any_order", ["VER", "VER", "LEC"], ctx()), false);
});

// ─── scoreSingleBet — branches non couvertes ──────────────────────────────────

test("all_in correct → ×3 les points de base", () => {
  const r = scoreSingleBet("winner_exact", "VER", ctx(), { joker: false, all_in: true, safe_bet: false });
  assert.equal(r.correct, true);
  assert.equal(r.finalPoints, 30 * 3); // 90
});

test("safe_bet correct → ×0.5 les points de base", () => {
  const r = scoreSingleBet("winner_exact", "VER", ctx(), { joker: false, all_in: false, safe_bet: true });
  assert.equal(r.correct, true);
  assert.equal(r.finalPoints, Math.floor(30 * 0.5)); // 15
});

test("dynamic scoring augmente les points pour un pari rare", () => {
  const r = scoreSingleBet(
    "winner_exact",
    "VER",
    ctx(),
    { joker: false, all_in: false, safe_bet: false },
    { dynamicScoring: true, pickRate: 0.1 }
  );
  assert.ok(r.finalPoints > 30, `doit dépasser les points de base (30), reçu : ${r.finalPoints}`);
});

test("pickRateSnapshot est null si pickRate non fourni", () => {
  const r = scoreSingleBet("winner_exact", "VER", ctx(), { joker: false, all_in: false, safe_bet: false });
  assert.equal(r.pickRateSnapshot, null);
});

test("pickRateSnapshot est transmis si pickRate fourni", () => {
  const r = scoreSingleBet(
    "winner_exact", "VER", ctx(),
    { joker: false, all_in: false, safe_bet: false },
    { pickRate: 0.4 }
  );
  assert.equal(r.pickRateSnapshot, 0.4);
});

// ─── stablePredictionKey ──────────────────────────────────────────────────────

test("stablePredictionKey sérialise un objet de façon stable", () => {
  const k1 = stablePredictionKey({ max: 4, min: 1 });
  const k2 = stablePredictionKey({ min: 1, max: 4 });
  assert.equal(k1, k2, "les clés doivent être identiques quelle que soit l'ordre des propriétés");
});

test("stablePredictionKey sérialise un tableau", () => {
  assert.equal(stablePredictionKey(["VER", "HAM", "LEC"]), '["VER","HAM","LEC"]');
});

test("stablePredictionKey sérialise null", () => {
  assert.equal(stablePredictionKey(null), "null");
});

test("pickRateKey préfixe le type de pari", () => {
  const k = pickRateKey("winner_exact", "VER");
  assert.ok(k.startsWith("winner_exact|"));
});
