import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateBetlaneItem,
  validateStage,
  parseRaceExtras,
} from "../../../backend/src/betting/validateSlip";
import type { BetlaneBetInput } from "../../../backend/src/betting/types";

// ─── validateStage ────────────────────────────────────────────────────────────

test("validateStage : étapes valides reconnues", () => {
  assert.equal(validateStage("race"), true);
  assert.equal(validateStage("qualifying"), true);
  assert.equal(validateStage("sprint"), true);
  assert.equal(validateStage("sprint_qualifying"), true);
});

test("validateStage : étapes invalides rejetées", () => {
  assert.equal(validateStage("final"), false);
  assert.equal(validateStage(""), false);
  assert.equal(validateStage("Race"), false);
  assert.equal(validateStage("RACE"), false);
});

// ─── validateBetlaneItem — cas valides ────────────────────────────────────────

test("validateBetlaneItem : winner_exact valide", () => {
  const bet: BetlaneBetInput = {
    bet_type: "winner_exact",
    prediction: "VER",
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), null);
});

test("validateBetlaneItem : podium_exact_order valide", () => {
  const bet: BetlaneBetInput = {
    bet_type: "podium_exact_order",
    prediction: ["VER", "NOR", "LEC"],
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), null);
});

test("validateBetlaneItem : number_of_dnfs_range valide", () => {
  const bet: BetlaneBetInput = {
    bet_type: "number_of_dnfs_range",
    prediction: { min: 1, max: 4 },
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), null);
});

test("validateBetlaneItem : safety_car_yes_no valide (boolean)", () => {
  const bet: BetlaneBetInput = {
    bet_type: "safety_car_yes_no",
    prediction: true,
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), null);
});

test("validateBetlaneItem : joker seul autorisé", () => {
  const bet: BetlaneBetInput = {
    bet_type: "fastest_lap",
    prediction: "HAM",
    joker: true,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), null);
});

// ─── validateBetlaneItem — cas invalides ──────────────────────────────────────

test("validateBetlaneItem : bet_type inconnu", () => {
  const bet = {
    bet_type: "unknown_type" as BetlaneBetInput["bet_type"],
    prediction: "VER",
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "invalid bet_type");
});

test("validateBetlaneItem : joker + all_in simultané → erreur", () => {
  const bet: BetlaneBetInput = {
    bet_type: "winner_exact",
    prediction: "VER",
    joker: true,
    all_in: true,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "at most one of joker, all_in, safe_bet");
});

test("validateBetlaneItem : all_in + safe_bet simultané → erreur", () => {
  const bet: BetlaneBetInput = {
    bet_type: "winner_exact",
    prediction: "VER",
    joker: false,
    all_in: true,
    safe_bet: true,
  };
  assert.equal(validateBetlaneItem(bet), "at most one of joker, all_in, safe_bet");
});

test("validateBetlaneItem : joker + all_in + safe_bet simultané → erreur", () => {
  const bet: BetlaneBetInput = {
    bet_type: "winner_exact",
    prediction: "VER",
    joker: true,
    all_in: true,
    safe_bet: true,
  };
  assert.equal(validateBetlaneItem(bet), "at most one of joker, all_in, safe_bet");
});

test("validateBetlaneItem : prediction vide pour winner_exact", () => {
  const bet: BetlaneBetInput = {
    bet_type: "winner_exact",
    prediction: "",
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "invalid prediction for bet_type");
});

test("validateBetlaneItem : podium_exact_order avec seulement 2 pilotes", () => {
  const bet: BetlaneBetInput = {
    bet_type: "podium_exact_order",
    prediction: ["VER", "NOR"],
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "invalid prediction for bet_type");
});

test("validateBetlaneItem : number_of_dnfs_exact négatif", () => {
  const bet: BetlaneBetInput = {
    bet_type: "number_of_dnfs_exact",
    prediction: -1,
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "invalid prediction for bet_type");
});

test("validateBetlaneItem : number_of_dnfs_range avec min > max", () => {
  const bet: BetlaneBetInput = {
    bet_type: "number_of_dnfs_range",
    prediction: { min: 5, max: 2 },
    joker: false,
    all_in: false,
    safe_bet: false,
  };
  assert.equal(validateBetlaneItem(bet), "invalid prediction for bet_type");
});

// ─── parseRaceExtras ──────────────────────────────────────────────────────────

test("parseRaceExtras : null retourne un objet vide", () => {
  assert.deepEqual(parseRaceExtras(null), {});
});

test("parseRaceExtras : undefined retourne un objet vide", () => {
  assert.deepEqual(parseRaceExtras(undefined), {});
});

test("parseRaceExtras : un tableau retourne un objet vide", () => {
  assert.deepEqual(parseRaceExtras([1, 2, 3]), {});
});

test("parseRaceExtras : objet valide est retourné tel quel", () => {
  const extras = { fastest_lap_driver_id: "HAM", safety_car: true };
  assert.deepEqual(parseRaceExtras(extras), extras);
});
