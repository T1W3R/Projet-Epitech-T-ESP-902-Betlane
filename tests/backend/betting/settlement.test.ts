import { test } from "node:test";
import assert from "node:assert/strict";
import type { PoolClient } from "pg";
import { settleBetlaneBets } from "../../../backend/src/betting/settlement";

const RACE_RESULT = {
  winner_id: "D1",
  top10_ids: ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10"],
  extras: {},
};

/**
 * Crée un PoolClient factice dont les réponses aux requêtes sont séquentielles.
 * Les deux premières requêtes retournent les données de course + les paris.
 * Toutes les requêtes UPDATE suivantes retournent { rows: [] }.
 */
function makeMockClient(bets: object[]): PoolClient {
  let callIndex = 0;
  const responses = [
    { rows: [RACE_RESULT] },
    { rows: bets },
  ];
  return {
    query: async (_sql: string, _params?: unknown[]) => {
      const resp = responses[callIndex];
      callIndex++;
      return resp ?? { rows: [] };
    },
  } as unknown as PoolClient;
}

test("settleBetlaneBets : un pari correct reçoit des points", async () => {
  const bets = [
    {
      id: "b1",
      user_id: "u1",
      team_id: "t1",
      bet_type: "winner_exact",
      prediction: "D1",
      joker: false,
      all_in: false,
      safe_bet: false,
    },
    {
      id: "b2",
      user_id: "u2",
      team_id: "t1",
      bet_type: "winner_exact",
      prediction: "D2",
      joker: false,
      all_in: false,
      safe_bet: false,
    },
  ];

  const result = await settleBetlaneBets(makeMockClient(bets), "race-1", "race");

  assert.equal(result.settled, 2, "les 2 paris doivent être réglés");
  assert.ok(result.pointsByUser.has("u1"), "u1 doit avoir des points (pari correct)");
  assert.ok(!result.pointsByUser.has("u2"), "u2 ne doit pas avoir de points (pari incorrect)");
  const pts = result.pointsByUser.get("u1")!;
  assert.ok(pts > 0, `u1 doit avoir des points positifs, reçu : ${pts}`);
});

test("settleBetlaneBets : joker double les points d'un pari correct", async () => {
  const withoutJoker = [
    { id: "b1", user_id: "u1", team_id: "t1", bet_type: "winner_exact", prediction: "D1", joker: false, all_in: false, safe_bet: false },
  ];
  const withJoker = [
    { id: "b2", user_id: "u2", team_id: "t1", bet_type: "winner_exact", prediction: "D1", joker: true, all_in: false, safe_bet: false },
  ];

  const r1 = await settleBetlaneBets(makeMockClient(withoutJoker), "race-1", "race");
  const r2 = await settleBetlaneBets(makeMockClient(withJoker), "race-2", "race");

  const pts1 = r1.pointsByUser.get("u1")!;
  const pts2 = r2.pointsByUser.get("u2")!;
  assert.equal(pts2, pts1 * 2, `le joker doit doubler les points (${pts1} → ${pts2})`);
});

test("settleBetlaneBets : aucun pari en attente retourne 0 réglé", async () => {
  const result = await settleBetlaneBets(makeMockClient([]), "race-1", "race");
  assert.equal(result.settled, 0);
  assert.equal(result.pointsByUser.size, 0);
});

test("settleBetlaneBets : erreur si race_result introuvable", async () => {
  const emptyClient: PoolClient = {
    query: async () => ({ rows: [] }),
  } as unknown as PoolClient;

  await assert.rejects(
    () => settleBetlaneBets(emptyClient, "course-inconnue", "race"),
    (err: Error) => {
      assert.ok(
        err.message.includes("no race results"),
        `message attendu "no race results", reçu : "${err.message}"`
      );
      return true;
    }
  );
});

test("settleBetlaneBets : plusieurs paris de la même équipe cumulent les points", async () => {
  const bets = [
    { id: "b1", user_id: "u1", team_id: "t1", bet_type: "winner_exact", prediction: "D1", joker: false, all_in: false, safe_bet: false },
    { id: "b2", user_id: "u1", team_id: "t1", bet_type: "fastest_lap", prediction: "D2", joker: false, all_in: false, safe_bet: false },
  ];

  const result = await settleBetlaneBets(makeMockClient(bets), "race-1", "race");

  assert.equal(result.settled, 2);
  const pts = result.pointsByUser.get("u1")!;
  assert.ok(pts > 0, `u1 doit avoir des points cumulés`);
});

// ─── settleBetlaneWithPool ────────────────────────────────────────────────────

import type { Pool, PoolClient } from "pg";
import { settleBetlaneWithPool } from "../../../backend/src/betting/settlement";

function makeMockPool(bets: object[]): Pool {
  const client = makeMockClient(bets);
  const mockClient = {
    ...client,
    query: async (sql: string, params?: unknown[]) => (client as any).query(sql, params),
    release: () => {},
  } as unknown as PoolClient;

  return {
    connect: async () => mockClient,
  } as unknown as Pool;
}

test("settleBetlaneWithPool : commit réussi retourne le résultat", async () => {
  const bets = [
    { id: "b1", user_id: "u1", team_id: "t1", bet_type: "winner_exact", prediction: "D1", joker: false, all_in: false, safe_bet: false },
  ];

  // Le mock client doit aussi gérer BEGIN / COMMIT
  let callIndex = 0;
  const responses = [
    { rows: [] },                    // BEGIN
    { rows: [RACE_RESULT] },         // race_results
    { rows: bets },                  // betlane_bets SELECT
    { rows: [] },                    // UPDATE betlane_bets
    { rows: [] },                    // UPDATE team_members
    { rows: [] },                    // COMMIT
  ];

  const fullClient: PoolClient = {
    query: async (_sql: string, _params?: unknown[]) => {
      const resp = responses[callIndex];
      callIndex++;
      return resp ?? { rows: [] };
    },
    release: () => {},
  } as unknown as PoolClient;

  const pool: Pool = {
    connect: async () => fullClient,
  } as unknown as Pool;

  const result = await settleBetlaneWithPool(pool, "race-1", "race");
  assert.equal(result.settled, 1);
  assert.ok(result.pointsByUser.has("u1"));
});

test("settleBetlaneWithPool : rollback si la settlement échoue", async () => {
  let queryCount = 0;
  const failClient: PoolClient = {
    query: async (sql: string) => {
      queryCount++;
      if (sql.includes("race_results")) throw new Error("DB error");
      return { rows: [] };
    },
    release: () => {},
  } as unknown as PoolClient;

  const pool: Pool = {
    connect: async () => failClient,
  } as unknown as Pool;

  await assert.rejects(
    () => settleBetlaneWithPool(pool, "race-1", "race"),
    { message: "DB error" }
  );
});
