/**
 * Vérifie si l'émulateur de course est configuré (EXPO_PUBLIC_RACE_EMULATOR_URL ou extra.raceEmulatorUrl).
 */
export function isEmulatorConfigured(): boolean {
  const url =
    (typeof process !== "undefined" &&
      process.env?.EXPO_PUBLIC_RACE_EMULATOR_URL) ||
    "";
  if (url && url.trim()) return true;
  try {
    const Constants = require("expo-constants").default;
    return !!(Constants.expoConfig?.extra?.raceEmulatorUrl || "").trim();
  } catch {
    return false;
  }
}
