import { renderHook, waitFor } from "@testing-library/react-native";
import { useBetting } from "../../../Mobile/src/hooks/useBetting";
import { listMarkets, listSelections } from "../../../Mobile/src/services/bettingService";

jest.mock("../../../Mobile/src/services/bettingService", () => ({
  listMarkets: jest.fn(),
  listSelections: jest.fn(),
}));

const mockListMarkets = listMarkets as jest.MockedFunction<typeof listMarkets>;
const mockListSelections = listSelections as jest.MockedFunction<typeof listSelections>;

const MARKETS = [
  {
    id: "m1",
    race_id: "r1",
    type: "winner" as const,
    status: "open" as const,
    created_at: "2025-01-01",
  },
];

const SELECTIONS = [
  {
    id: "s1",
    market_id: "m1",
    driver_id: "VER",
    name: "Verstappen",
    odds_decimal: 1.5,
    status: "open" as const,
  },
];

beforeEach(() => {
  mockListMarkets.mockResolvedValue(MARKETS);
  mockListSelections.mockResolvedValue(SELECTIONS);
});

afterEach(() => {
  jest.clearAllMocks();
});

// ─── useBetting ───────────────────────────────────────────────────────────────

describe("useBetting", () => {
  test("état initial : loading est true, markets est vide, error est null", () => {
    const { result } = renderHook(() => useBetting("r1"));
    expect(result.current.loading).toBe(true);
    expect(result.current.markets).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  test("après chargement : loading passe à false et markets est rempli", async () => {
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.markets).toEqual(MARKETS);
  });

  test("après chargement : les sélections sont indexées par marché", async () => {
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.selectionsByMarket["m1"]).toEqual(SELECTIONS);
  });

  test("listMarkets est appelé avec le raceId correct", async () => {
    const { result } = renderHook(() => useBetting("race-monaco"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListMarkets).toHaveBeenCalledWith("race-monaco");
  });

  test("listSelections est appelé pour chaque marché", async () => {
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListSelections).toHaveBeenCalledWith("m1");
  });

  test("erreur réseau : error est renseigné, markets reste vide", async () => {
    mockListMarkets.mockRejectedValue(new Error("Réseau indisponible"));
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Réseau indisponible");
    expect(result.current.markets).toEqual([]);
  });

  test("refresh() recharge les données depuis l'API", async () => {
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListMarkets).toHaveBeenCalledTimes(1);

    await result.current.refresh();

    expect(mockListMarkets).toHaveBeenCalledTimes(2);
  });

  test("erreur sans .message → error vaut 'Erreur'", async () => {
    // L'erreur n'est pas une instance d'Error (pas de .message)
    mockListMarkets.mockRejectedValue({ code: "TIMEOUT" });
    const { result } = renderHook(() => useBetting("r1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Erreur");
  });
});
