import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

/**
 * Tests de replaceBetlaneSlip.
 * La validation métier (lignes 9-34) est testée sans DB.
 * Pour les tests DB, on injecte un pool mock via require.cache.
 */

const __filename = fileURLToPath(import.meta.url);
const _require = createRequire(__filename);
const ROOT = path.resolve(path.dirname(__filename), "../../..");

type SlipResult = { ok: true; bets: unknown[] };
let replaceBetlaneSlip: (
  userId: string,
  body: { team_id: string; race_id: string; stage?: string; bets: unknown[] }
) => Promise<SlipResult>;

const VALID_BET = {
  bet_type: "winner_exact",
  prediction: "VER",
  joker: false,
  all_in: false,
  safe_bet: false,
};

before(() => {
  const mockPool = {
    connect: async () => ({
      query: async (sql: string) => {
        // Membership check
        if (/team_members/.test(sql)) return { rowCount: 1, rows: [] };
        // SELECT après COMMIT
        if (/SELECT \* FROM public\.betlane_bets/.test(sql))
          return { rows: [{ id: "b1", bet_type: "winner_exact" }] };
        return { rows: [] };
      },
      release: () => {},
    }),
  };

  const DB_PATH = path.resolve(ROOT, "backend/src/app/models/db.ts");
  (_require as any).cache[DB_PATH] = {
    id: DB_PATH, filename: DB_PATH, loaded: true,
    exports: { pool: mockPool },
    children: [], paths: [],
  };

  const svc = _require(path.resolve(ROOT, "backend/src/app/services/betlane.service.ts"));
  replaceBetlaneSlip = svc.replaceBetlaneSlip;
});

// ─── Validation des paramètres obligatoires ───────────────────────────────────

test("replaceBetlaneSlip : team_id manquant → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", { team_id: "", race_id: "r1", bets: [] }),
    { message: "team_id, race_id, bets (array) required" }
  );
});

test("replaceBetlaneSlip : race_id manquant → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", { team_id: "t1", race_id: "", bets: [] }),
    { message: "team_id, race_id, bets (array) required" }
  );
});

test("replaceBetlaneSlip : bets n'est pas un tableau → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", { team_id: "t1", race_id: "r1", bets: null as any }),
    { message: "team_id, race_id, bets (array) required" }
  );
});

// ─── Validation du stage ──────────────────────────────────────────────────────

test("replaceBetlaneSlip : stage invalide → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", { team_id: "t1", race_id: "r1", stage: "finale", bets: [] }),
    { message: "invalid stage" }
  );
});

test("replaceBetlaneSlip : stage 'qualifying' accepté", async () => {
  const result = await replaceBetlaneSlip("u1", {
    team_id: "t1", race_id: "r1", stage: "qualifying", bets: [VALID_BET],
  });
  assert.equal(result.ok, true);
});

// ─── Validation des paris individuels ────────────────────────────────────────

test("replaceBetlaneSlip : bet_type inconnu → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", {
      team_id: "t1", race_id: "r1",
      bets: [{ bet_type: "invalid_type", prediction: "VER", joker: false, all_in: false, safe_bet: false }],
    }),
    { message: "invalid bet_type" }
  );
});

test("replaceBetlaneSlip : all_in + safe_bet simultané → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", {
      team_id: "t1", race_id: "r1",
      bets: [{ bet_type: "winner_exact", prediction: "VER", joker: false, all_in: true, safe_bet: true }],
    }),
    { message: "at most one of joker, all_in, safe_bet" }
  );
});

test("replaceBetlaneSlip : prediction invalide pour le type → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", {
      team_id: "t1", race_id: "r1",
      bets: [{ bet_type: "winner_exact", prediction: "", joker: false, all_in: false, safe_bet: false }],
    }),
    { message: "invalid prediction for bet_type" }
  );
});

// ─── Validation du joker unique ───────────────────────────────────────────────

test("replaceBetlaneSlip : deux jokers dans le slip → erreur", async () => {
  await assert.rejects(
    () => replaceBetlaneSlip("u1", {
      team_id: "t1", race_id: "r1",
      bets: [
        { bet_type: "winner_exact",  prediction: "VER", joker: true,  all_in: false, safe_bet: false },
        { bet_type: "fastest_lap",   prediction: "HAM", joker: true,  all_in: false, safe_bet: false },
      ],
    }),
    { message: "at most one joker per slip" }
  );
});

test("replaceBetlaneSlip : un seul joker autorisé", async () => {
  const result = await replaceBetlaneSlip("u1", {
    team_id: "t1", race_id: "r1",
    bets: [
      { bet_type: "winner_exact", prediction: "VER", joker: true,  all_in: false, safe_bet: false },
      { bet_type: "fastest_lap",  prediction: "HAM", joker: false, all_in: false, safe_bet: false },
    ],
  });
  assert.equal(result.ok, true);
});

// ─── Slip valide complet ──────────────────────────────────────────────────────

test("replaceBetlaneSlip : slip valide retourne ok + bets", async () => {
  const result = await replaceBetlaneSlip("u1", {
    team_id: "t1", race_id: "r1", stage: "race",
    bets: [VALID_BET],
  });
  assert.equal(result.ok, true);
  assert.ok(Array.isArray(result.bets));
});

test("replaceBetlaneSlip : slip vide (0 paris) est accepté", async () => {
  const result = await replaceBetlaneSlip("u1", {
    team_id: "t1", race_id: "r1", bets: [],
  });
  assert.equal(result.ok, true);
});
