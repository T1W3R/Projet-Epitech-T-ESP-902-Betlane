/**
 * Tests des fonctions pures exportées par useF1SeasonData.ts.
 * Le hook React lui-même n'est pas testé ici (dépend de RTK Query).
 */

// Mocks des modules avec dépendances externes (RTK Query, mockData, emulatorConfig)
jest.mock("../../../Mobile/src/services/f1Api", () => ({
  useGetSeasonRacesQuery: jest.fn(),
  useGetSeasonDriversQuery: jest.fn(),
  useGetSeasonTeamsQuery: jest.fn(),
}));

jest.mock("../../../Mobile/src/data/mockData", () => ({
  allRaces: [],
  qualifyingDrivers: [],
  getEmulatorTestRace: jest.fn(() => ({
    id: "test-emulator",
    name: "Emulator Race",
  })),
  EMULATOR_TEST_RACE_ID: "test-emulator",
  currentRace: { id: "current", name: "Current Race" },
  mockTeams: [],
}));

jest.mock("../../../Mobile/src/utils/emulatorConfig", () => ({
  isEmulatorConfigured: jest.fn(() => false),
}));

import {
  isGpFinished,
  isRaceLiveBySchedule,
  getNextStage,
  getStagesForRace,
  getStageSchedule,
  canBetOnStage,
  STAGE_LABELS,
} from "../../../Mobile/src/hooks/useF1SeasonData";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PAST = "2020-01-01";
const FUTURE = "2099-12-31";

function makeRace(overrides: Record<string, unknown> = {}) {
  return {
    id: "r1",
    name: "Monaco GP",
    circuit: "Circuit de Monaco",
    date: FUTURE,
    round: 7,
    country: "Monaco",
    flag: "🇲🇨",
    isSprintWeekend: false,
    schedule: {
      qualifying: { date: FUTURE, time: "14:00" },
      race: { date: FUTURE, time: "15:00" },
    },
    ...overrides,
  } as any;
}

// ─── isGpFinished ─────────────────────────────────────────────────────────────

describe("isGpFinished", () => {
  test("retourne true si la course est dans le passé lointain", () => {
    const race = makeRace({
      schedule: { race: { date: PAST, time: "15:00" } },
    });
    expect(isGpFinished(race)).toBe(true);
  });

  test("retourne false si la course est dans le futur", () => {
    const race = makeRace();
    expect(isGpFinished(race)).toBe(false);
  });

  test("retourne true si pas de schedule (race sans date)", () => {
    const race = makeRace({ schedule: null });
    expect(isGpFinished(race)).toBe(true);
  });

  test("retourne true si schedule.race n'a pas de date", () => {
    const race = makeRace({ schedule: { race: {} } });
    expect(isGpFinished(race)).toBe(true);
  });
});

// ─── isRaceLiveBySchedule ─────────────────────────────────────────────────────

describe("isRaceLiveBySchedule", () => {
  test("retourne false si la course n'a pas encore commencé (futur lointain)", () => {
    const race = makeRace();
    expect(isRaceLiveBySchedule(race)).toBe(false);
  });

  test("retourne false si la course est terminée (passé lointain)", () => {
    const race = makeRace({
      schedule: { race: { date: PAST, time: "15:00" } },
    });
    expect(isRaceLiveBySchedule(race)).toBe(false);
  });

  test("retourne false si pas de schedule", () => {
    const race = makeRace({ schedule: null });
    expect(isRaceLiveBySchedule(race)).toBe(false);
  });

  test("retourne true si la course est en cours (horodatage proche du début)", () => {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
    const dateStr = oneMinuteAgo.toISOString().slice(0, 10);
    const timeStr = oneMinuteAgo.toTimeString().slice(0, 5);
    const race = makeRace({
      schedule: { race: { date: dateStr, time: timeStr } },
    });
    expect(isRaceLiveBySchedule(race)).toBe(true);
  });
});

// ─── getNextStage ─────────────────────────────────────────────────────────────

describe("getNextStage", () => {
  test("retourne 'race' si pas de schedule", () => {
    const race = makeRace({ schedule: null });
    expect(getNextStage(race)).toBe("race");
  });

  test("retourne 'qualifying' si qualifying est à venir (weekend classique)", () => {
    const race = makeRace({
      schedule: {
        qualifying: { date: FUTURE, time: "14:00" },
        race: { date: FUTURE, time: "15:00" },
      },
    });
    expect(getNextStage(race)).toBe("qualifying");
  });

  test("retourne null si toutes les étapes sont passées", () => {
    const race = makeRace({
      schedule: {
        qualifying: { date: PAST, time: "14:00" },
        race: { date: PAST, time: "15:00" },
      },
    });
    expect(getNextStage(race)).toBeNull();
  });

  test("retourne 'sprint_qualifying' pour un weekend sprint", () => {
    const race = makeRace({
      isSprintWeekend: true,
      schedule: {
        sprintQualifying: { date: FUTURE, time: "12:00" },
        sprint: { date: FUTURE, time: "15:00" },
        qualifying: { date: FUTURE, time: "17:00" },
        race: { date: FUTURE, time: "15:00" },
      },
    });
    expect(getNextStage(race)).toBe("sprint_qualifying");
  });
});

// ─── getStagesForRace ─────────────────────────────────────────────────────────

describe("getStagesForRace", () => {
  test("weekend classique → [qualifying, race]", () => {
    expect(getStagesForRace(makeRace())).toEqual(["qualifying", "race"]);
  });

  test("weekend sprint → 4 étapes", () => {
    const race = makeRace({
      isSprintWeekend: true,
      schedule: {
        sprintQualifying: { date: FUTURE, time: "12:00" },
        sprint: { date: FUTURE, time: "13:30" },
        qualifying: { date: FUTURE, time: "14:00" },
        race: { date: FUTURE, time: "15:00" },
      },
    });
    const stages = getStagesForRace(race);
    expect(stages).toHaveLength(4);
    expect(stages).toContain("sprint");
    expect(stages).toContain("sprint_qualifying");
  });

  test("sans schedule → [race]", () => {
    expect(getStagesForRace(makeRace({ schedule: null }))).toEqual(["race"]);
  });
});

// ─── getStageSchedule ─────────────────────────────────────────────────────────

describe("getStageSchedule", () => {
  test("retourne la date et l'heure pour 'qualifying'", () => {
    const race = makeRace();
    const result = getStageSchedule(race, "qualifying");
    expect(result).toEqual({ date: FUTURE, time: "14:00" });
  });

  test("retourne la date et l'heure pour 'race'", () => {
    const race = makeRace();
    const result = getStageSchedule(race, "race");
    expect(result).toEqual({ date: FUTURE, time: "15:00" });
  });

  test("retourne null si pas de schedule", () => {
    expect(getStageSchedule(makeRace({ schedule: null }), "race")).toBeNull();
  });

  test("retourne null si l'étape n'a pas de date", () => {
    const race = makeRace({ schedule: { qualifying: {}, race: {} } });
    expect(getStageSchedule(race, "qualifying")).toBeNull();
  });

  test("retourne l'horaire pour sprint_qualifying", () => {
    const race = makeRace({
      schedule: { sprintQualifying: { date: FUTURE, time: "12:00" } },
    });
    expect(getStageSchedule(race, "sprint_qualifying")).toEqual({
      date: FUTURE,
      time: "12:00",
    });
  });
});

// ─── canBetOnStage ────────────────────────────────────────────────────────────

describe("canBetOnStage", () => {
  test("retourne true si l'étape est dans le futur", () => {
    expect(canBetOnStage(makeRace(), "qualifying")).toBe(true);
    expect(canBetOnStage(makeRace(), "race")).toBe(true);
  });

  test("retourne false si l'étape est passée", () => {
    const race = makeRace({
      schedule: {
        qualifying: { date: PAST, time: "14:00" },
        race: { date: FUTURE, time: "15:00" },
      },
    });
    expect(canBetOnStage(race, "qualifying")).toBe(false);
  });

  test("retourne false si pas de date pour l'étape", () => {
    const race = makeRace({ schedule: { qualifying: {}, race: {} } });
    expect(canBetOnStage(race, "qualifying")).toBe(false);
  });
});

// ─── STAGE_LABELS ─────────────────────────────────────────────────────────────

describe("STAGE_LABELS", () => {
  test("contient les 4 étapes avec des libellés en français", () => {
    expect(STAGE_LABELS.race).toBeDefined();
    expect(STAGE_LABELS.qualifying).toBeDefined();
    expect(STAGE_LABELS.sprint).toBeDefined();
    expect(STAGE_LABELS.sprint_qualifying).toBeDefined();
    expect(typeof STAGE_LABELS.race).toBe("string");
  });
});
