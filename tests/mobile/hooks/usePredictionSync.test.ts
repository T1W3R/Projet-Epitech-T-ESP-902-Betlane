/**
 * Tests de usePredictionSync.
 * On mocke predictionService avec des jest.fn() directement dans la factory
 * pour éviter le problème de hoisting.
 */

jest.mock("../../../Mobile/src/services/predictionService", () => ({
  getPrediction: jest.fn(),
  savePrediction: jest.fn(),
}));

jest.mock("../../../Mobile/src/data/mockData", () => ({}));

import { renderHook, act, waitFor } from "@testing-library/react-native";
import { usePredictionSync } from "../../../Mobile/src/hooks/usePredictionSync";
import {
  getPrediction,
  savePrediction,
} from "../../../Mobile/src/services/predictionService";

const mockGetPrediction = getPrediction as jest.MockedFunction<typeof getPrediction>;
const mockSavePrediction = savePrediction as jest.MockedFunction<typeof savePrediction>;

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const VER = { id: "VER", name: "Verstappen", team: "Red Bull" };
const NOR = { id: "NOR", name: "Norris",     team: "McLaren" };
const LEC = { id: "LEC", name: "Leclerc",    team: "Ferrari" };

const POOL = [VER, NOR, LEC] as any[];

function baseParams(overrides = {}) {
  return {
    teamId: "t1",
    raceId: "r1",
    stage: "race" as const,
    type: "winner" as const,
    rankedDrivers: [],
    setRankedDrivers: jest.fn(),
    pool: POOL,
    ...overrides,
  };
}

afterEach(() => jest.clearAllMocks());

// ─── Chargement initial (useEffect) ──────────────────────────────────────────

describe("chargement initial depuis la DB", () => {
  test("appelle getPrediction avec les bons paramètres", async () => {
    mockGetPrediction.mockResolvedValue(null);
    renderHook(() => usePredictionSync(baseParams()));
    await waitFor(() => expect(mockGetPrediction).toHaveBeenCalledWith("t1", "r1", "race"));
  });

  test("ne fait rien si type est null", async () => {
    renderHook(() => usePredictionSync(baseParams({ type: null })));
    await new Promise((r) => setTimeout(r, 50));
    expect(mockGetPrediction).not.toHaveBeenCalled();
  });

  test("ne met pas à jour les drivers si getPrediction retourne null", async () => {
    mockGetPrediction.mockResolvedValue(null);
    const setRankedDrivers = jest.fn();
    renderHook(() => usePredictionSync(baseParams({ setRankedDrivers })));
    await waitFor(() => expect(mockGetPrediction).toHaveBeenCalled());
    expect(setRankedDrivers).not.toHaveBeenCalled();
  });

  test("appelle setRankedDrivers avec les pilotes trouvés dans le pool", async () => {
    mockGetPrediction.mockResolvedValue({ selections: ["VER", "NOR"] } as any);
    const setRankedDrivers = jest.fn();
    renderHook(() => usePredictionSync(baseParams({ setRankedDrivers })));
    await waitFor(() => expect(setRankedDrivers).toHaveBeenCalled());
    expect(setRankedDrivers).toHaveBeenCalledWith([VER, NOR]);
  });

  test("ignore les IDs introuvables dans le pool", async () => {
    mockGetPrediction.mockResolvedValue({ selections: ["VER", "UNKNOWN"] } as any);
    const setRankedDrivers = jest.fn();
    renderHook(() => usePredictionSync(baseParams({ setRankedDrivers })));
    await waitFor(() => expect(setRankedDrivers).toHaveBeenCalled());
    expect(setRankedDrivers).toHaveBeenCalledWith([VER]);
  });

  test("n'appelle pas setRankedDrivers si tous les IDs sont introuvables", async () => {
    mockGetPrediction.mockResolvedValue({ selections: ["GHOST"] } as any);
    const setRankedDrivers = jest.fn();
    renderHook(() => usePredictionSync(baseParams({ setRankedDrivers })));
    await waitFor(() => expect(mockGetPrediction).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(setRankedDrivers).not.toHaveBeenCalled();
  });
});

// ─── persist ──────────────────────────────────────────────────────────────────

describe("persist", () => {
  test("appelle savePrediction avec les IDs des pilotes classés", async () => {
    mockGetPrediction.mockResolvedValue(null);
    mockSavePrediction.mockResolvedValue({} as any);

    const { result } = renderHook(() =>
      usePredictionSync(baseParams({ rankedDrivers: [VER, LEC] }))
    );

    await act(async () => {
      await result.current.persist();
    });

    expect(mockSavePrediction).toHaveBeenCalledWith(
      "t1", "r1", "race", "winner", ["VER", "LEC"]
    );
  });

  test("ne fait rien si type est null", async () => {
    mockGetPrediction.mockResolvedValue(null);

    const { result } = renderHook(() =>
      usePredictionSync(baseParams({ type: null, rankedDrivers: [VER] }))
    );

    await act(async () => {
      await result.current.persist();
    });

    expect(mockSavePrediction).not.toHaveBeenCalled();
  });

  test("persist est une Promise résoluble", async () => {
    mockGetPrediction.mockResolvedValue(null);
    mockSavePrediction.mockResolvedValue({} as any);

    const { result } = renderHook(() =>
      usePredictionSync(baseParams({ rankedDrivers: [NOR] }))
    );

    let resolved = false;
    await act(async () => {
      await result.current.persist().then(() => { resolved = true; });
    });

    expect(resolved).toBe(true);
  });
});

// ─── Nettoyage (cleanup) ──────────────────────────────────────────────────────

test("n'appelle pas setRankedDrivers si le composant est démonté avant la résolution", async () => {
  let resolveGet!: (v: any) => void;
  mockGetPrediction.mockReturnValue(new Promise((r) => { resolveGet = r; }));
  const setRankedDrivers = jest.fn();

  const { unmount } = renderHook(() =>
    usePredictionSync(baseParams({ setRankedDrivers }))
  );

  unmount();

  resolveGet({ selections: ["VER"] });

  await new Promise((r) => setTimeout(r, 50));
  expect(setRankedDrivers).not.toHaveBeenCalled();
});
