import { Dimensions, PixelRatio } from "react-native";
import { scaleW, scaleH, scaleFont, getContentMaxWidth } from "../../../Mobile/src/utils/responsive";

/**
 * Dimensions de référence du design (iPhone 14 / Figma)
 * correspondant aux constantes BASE_WIDTH=393 et BASE_HEIGHT=852.
 */
const BASE = { width: 393, height: 852, scale: 3, fontScale: 1 };

beforeEach(() => {
  jest.spyOn(Dimensions, "get").mockReturnValue(BASE);
  jest.spyOn(PixelRatio, "roundToNearestPixel").mockImplementation((v) => Math.round(v));
});

afterEach(() => {
  jest.restoreAllMocks();
});

// ─── scaleW ───────────────────────────────────────────────────────────────────

describe("scaleW", () => {
  test("à la résolution de référence (393px) → valeur inchangée", () => {
    expect(scaleW(100)).toBe(100);
    expect(scaleW(50)).toBe(50);
    expect(scaleW(0)).toBe(0);
  });

  test("écran double (786px) → valeur doublée", () => {
    jest.spyOn(Dimensions, "get").mockReturnValue({ ...BASE, width: 786 });
    expect(scaleW(100)).toBe(200);
  });

  test("écran plus petit (300px) → valeur réduite", () => {
    jest.spyOn(Dimensions, "get").mockReturnValue({ ...BASE, width: 300 });
    expect(scaleW(100)).toBe(Math.round((300 / 393) * 100));
  });
});

// ─── scaleH ───────────────────────────────────────────────────────────────────

describe("scaleH", () => {
  test("à la résolution de référence (852px) → valeur inchangée", () => {
    expect(scaleH(100)).toBe(100);
  });

  test("écran double en hauteur → valeur doublée", () => {
    jest.spyOn(Dimensions, "get").mockReturnValue({ ...BASE, height: 1704 });
    expect(scaleH(100)).toBe(200);
  });
});

// ─── scaleFont ────────────────────────────────────────────────────────────────

describe("scaleFont", () => {
  test("à la résolution de référence → valeur inchangée (scale = 1.0)", () => {
    expect(scaleFont(16)).toBe(16);
    expect(scaleFont(14)).toBe(14);
  });

  test("écran large → plafonné à 1.3×", () => {
    jest.spyOn(Dimensions, "get").mockReturnValue({ ...BASE, width: 2000 });
    expect(scaleFont(16)).toBe(Math.round(16 * 1.3));
  });
});

// ─── getContentMaxWidth ───────────────────────────────────────────────────────

describe("getContentMaxWidth", () => {
  test("retourne une largeur ≤ à la largeur de l'écran", () => {
    const result = getContentMaxWidth();
    const { width } = Dimensions.get("window");
    expect(result).toBeLessThanOrEqual(width);
    expect(result).toBeGreaterThan(0);
  });
});
