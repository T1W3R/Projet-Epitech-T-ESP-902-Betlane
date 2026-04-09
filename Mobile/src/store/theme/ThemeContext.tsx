import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const THEME_KEY = "f1mates_theme";

export type ThemeMode = "dark" | "light";

export type ThemeColors = {
  colorCrimson: string;
  colorGold: string;
  colorMediumseagreen: string;
  colorGray100: string;
  colorGray200: string;
  colorGray300: string;
  colorGray400: string;
  colorGray500: string;
  colorWhite: string;
  colorWhitesmoke: string;
};

export const DarkColors: ThemeColors = {
  colorCrimson: "#e53e3e",
  colorGold: "#ffcc00",
  colorMediumseagreen: "#38a169",
  colorGray100: "#121214",
  colorGray200: "#1c1c1f",
  colorGray300: "#252529",
  colorGray400: "rgba(37, 37, 41, 0.8)",
  colorGray500: "rgba(255, 255, 255, 0.5)",
  colorWhite: "#ffffff",
  colorWhitesmoke: "#a1a1aa",
};

export const LightColors: ThemeColors = {
  colorCrimson: "#dc2626",
  colorGold: "#ca8a04",
  colorMediumseagreen: "#16a34a",
  colorGray100: "#f5f5f7",
  colorGray200: "#ffffff",
  colorGray300: "#e8e8ed",
  colorGray400: "rgba(230, 230, 235, 0.8)",
  colorGray500: "rgba(0, 0, 0, 0.35)",
  colorWhite: "#1a1a1a",
  colorWhitesmoke: "#6b7280",
};

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("dark");

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") {
        setMode(saved);
      }
    })();
  }, []);

  const setTheme = useCallback(async (newMode: ThemeMode) => {
    setMode(newMode);
    await AsyncStorage.setItem(THEME_KEY, newMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(mode === "dark" ? "light" : "dark");
  }, [mode, setTheme]);

  const value = useMemo(
    () => ({
      mode,
      colors: mode === "dark" ? DarkColors : LightColors,
      isDark: mode === "dark",
      toggleTheme,
      setTheme,
    }),
    [mode, toggleTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("ThemeProvider missing");
  return ctx;
}
