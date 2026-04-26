/**
 * Tests de predictionService.ts.
 * On mocke dbClient pour éviter tout appel réseau.
 * Les jest.fn() sont créés directement dans la factory pour éviter le problème
 * de hoisting (la factory s'exécute avant les assignations de variables).
 */

jest.mock("../../../Mobile/src/services/dbClient", () => ({
  db: {
    query: jest.fn(),
    getUser: jest.fn(() => ({ id: "u1", email: "u1@test.local" })),
  },
}));

jest.mock("expo-constants", () => ({ default: { expoConfig: {} } }));

import { db } from "../../../Mobile/src/services/dbClient";
import {
  savePrediction,
  getPrediction,
  saveTeamPrediction,
  getTeamPrediction,
} from "../../../Mobile/src/services/predictionService";

const mockQuery = db.query as jest.MockedFunction<typeof db.query>;

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const USER_PRED = {
  id: "pred-1",
  user_id: "u1",
  team_id: "t1",
  race_id: "r1",
  stage: "race" as const,
  type: "winner" as const,
  selections: ["VER"],
  odds: null,
  status: "pending" as const,
  created_at: "2025-01-01",
  updated_at: "2025-01-01",
};

const TEAM_PRED = {
  id: "tpred-1",
  team_id: "t1",
  race_id: "r1",
  stage: "race" as const,
  type: "podium" as const,
  selections: ["VER", "NOR", "LEC"],
  updated_at: "2025-01-01",
};

afterEach(() => jest.clearAllMocks());

// ─── savePrediction ───────────────────────────────────────────────────────────

describe("savePrediction", () => {
  test("appelle db.query en POST et retourne la prédiction créée", async () => {
    mockQuery.mockResolvedValue({ data: USER_PRED, error: null });

    const result = await savePrediction("t1", "r1", "race", "winner", ["VER"]);

    expect(mockQuery).toHaveBeenCalledWith(
      "/api/user-predictions",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.selections).toEqual(["VER"]);
    expect(result.type).toBe("winner");
  });

  test("transmet les odds dans le corps JSON", async () => {
    mockQuery.mockResolvedValue({
      data: { ...USER_PRED, odds: { VER: 1.5 } },
      error: null,
    });

    await savePrediction("t1", "r1", "race", "winner", ["VER"], { VER: 1.5 });

    const body = JSON.parse((mockQuery.mock.calls[0][1] as any).body);
    expect(body.odds).toEqual({ VER: 1.5 });
  });

  test("odds vaut null si non fournis", async () => {
    mockQuery.mockResolvedValue({ data: USER_PRED, error: null });

    await savePrediction("t1", "r1", "race", "winner", ["VER"]);

    const body = JSON.parse((mockQuery.mock.calls[0][1] as any).body);
    expect(body.odds).toBeNull();
  });

  test("normalise selections à [] si absent dans la réponse", async () => {
    mockQuery.mockResolvedValue({
      data: { ...USER_PRED, selections: undefined },
      error: null,
    });

    const result = await savePrediction("t1", "r1", "race", "winner", ["VER"]);
    expect(result.selections).toEqual([]);
  });

  test("lance une erreur si db.query retourne une erreur", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "Unauthorized" });

    await expect(
      savePrediction("t1", "r1", "race", "winner", ["VER"]),
    ).rejects.toThrow("Unauthorized");
  });
});

// ─── getPrediction ────────────────────────────────────────────────────────────

describe("getPrediction", () => {
  test("retourne la prédiction si elle existe", async () => {
    mockQuery.mockResolvedValue({ data: [USER_PRED], error: null });

    const result = await getPrediction("t1", "r1", "race");

    expect(result).not.toBeNull();
    expect(result!.selections).toEqual(["VER"]);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining("user_predictions"),
    );
  });

  test("retourne null si la liste est vide", async () => {
    mockQuery.mockResolvedValue({ data: [], error: null });
    expect(await getPrediction("t1", "r1", "race")).toBeNull();
  });

  test("retourne null si data est null", async () => {
    mockQuery.mockResolvedValue({ data: null, error: null });
    expect(await getPrediction("t1", "r1", "race")).toBeNull();
  });

  test("ignore les erreurs 'not found' et retourne null", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "resource not found" });
    expect(await getPrediction("t1", "r1", "race")).toBeNull();
  });

  test("propage les erreurs inattendues", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "DB connection failed" });
    await expect(getPrediction("t1", "r1", "race")).rejects.toThrow(
      "DB connection failed",
    );
  });

  test("inclut team_id, race_id et stage dans l'URL", async () => {
    mockQuery.mockResolvedValue({ data: [USER_PRED], error: null });
    await getPrediction("myteam", "r2025br", "qualifying");
    expect(mockQuery.mock.calls[0][0]).toContain("team_id=eq.myteam");
    expect(mockQuery.mock.calls[0][0]).toContain("race_id=eq.r2025br");
    expect(mockQuery.mock.calls[0][0]).toContain("stage=eq.qualifying");
  });
});

// ─── saveTeamPrediction ───────────────────────────────────────────────────────

describe("saveTeamPrediction", () => {
  test("appelle db.query en POST et retourne la prédiction équipe", async () => {
    mockQuery.mockResolvedValue({ data: TEAM_PRED, error: null });

    const result = await saveTeamPrediction("t1", "r1", "race", "podium", [
      "VER",
      "NOR",
      "LEC",
    ]);

    expect(mockQuery).toHaveBeenCalledWith(
      "/api/team-predictions",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.selections).toEqual(["VER", "NOR", "LEC"]);
  });

  test("normalise selections à [] si absent dans la réponse", async () => {
    mockQuery.mockResolvedValue({
      data: { ...TEAM_PRED, selections: null },
      error: null,
    });
    const result = await saveTeamPrediction("t1", "r1", "race", "winner", [
      "VER",
    ]);
    expect(result.selections).toEqual([]);
  });

  test("lance une erreur si db.query échoue", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "Forbidden" });
    await expect(
      saveTeamPrediction("t1", "r1", "race", "winner", ["VER"]),
    ).rejects.toThrow("Forbidden");
  });
});

// ─── getTeamPrediction ────────────────────────────────────────────────────────

describe("getTeamPrediction", () => {
  test("retourne la prédiction équipe si elle existe", async () => {
    mockQuery.mockResolvedValue({ data: [TEAM_PRED], error: null });

    const result = await getTeamPrediction("t1", "r1", "race");

    expect(result).not.toBeNull();
    expect(result!.team_id).toBe("t1");
  });

  test("retourne null si aucune prédiction", async () => {
    mockQuery.mockResolvedValue({ data: [], error: null });
    expect(await getTeamPrediction("t1", "r1", "race")).toBeNull();
  });

  test("ignore les erreurs 'not found' et retourne null", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "not found" });
    expect(await getTeamPrediction("t1", "r1", "race")).toBeNull();
  });

  test("propage les erreurs inattendues", async () => {
    mockQuery.mockResolvedValue({ data: null, error: "Server Error" });
    await expect(getTeamPrediction("t1", "r1", "race")).rejects.toThrow(
      "Server Error",
    );
  });
});
