import AsyncStorage from "@react-native-async-storage/async-storage";
import { saveLastLiveData, loadLastLiveData } from "../../../Mobile/src/utils/persistence";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    setItem: jest.fn(),
    getItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

// Données factices sans importer LiveRaceData (évite de charger f1DataService.ts)
const MOCK_DATA = {
  race: { id: "r1", name: "Monaco GP" } as any,
  leaderboard: [],
  status: "green" as const,
  currentLap: 45,
  totalLaps: 78,
  sessionTime: "01:23:45",
} as any;

const STORAGE_KEY = "last_live_race_data";

afterEach(() => {
  jest.clearAllMocks();
});

// ─── saveLastLiveData ─────────────────────────────────────────────────────────

describe("saveLastLiveData", () => {
  test("appelle AsyncStorage.setItem avec la bonne clé et les données sérialisées", async () => {
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    await saveLastLiveData(MOCK_DATA);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(MOCK_DATA));
  });

  test("ne rien faire si data est null", async () => {
    await saveLastLiveData(null);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });
});

// ─── loadLastLiveData ─────────────────────────────────────────────────────────

describe("loadLastLiveData", () => {
  test("retourne les données parsées si elles existent", async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(MOCK_DATA));
    const result = await loadLastLiveData();
    expect(result).toEqual(MOCK_DATA);
  });

  test("retourne null si aucune donnée en storage", async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    const result = await loadLastLiveData();
    expect(result).toBeNull();
  });

  test("appelle AsyncStorage.getItem avec la bonne clé", async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    await loadLastLiveData();
    expect(AsyncStorage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
  });

  test("retourne null si le JSON est corrompu", async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue("{ json invalide }}}");
    const result = await loadLastLiveData();
    expect(result).toBeNull();
  });
});
