import { getApiUrl } from "./dbClient";

/**
 * Derives the IA API base URL from the backend URL (same host, port 8000).
 */
export const getAiApiUrl = (): string => {
  const backendUrl = getApiUrl(); // e.g. "http://192.168.1.10:3001"
  return backendUrl.replace(/:3001$/, ":8000").replace(/:3001\//, ":8000/");
};

export interface AISuggestItem {
  driver_id: string;
  score: number;
  proba_podium: number;
  proba_top10: number;
  driver_code?: string;
  driver_name?: string;
}

export interface AISuggestions {
  items: AISuggestItem[];
  narrative: string | null;
}

/**
 * Fetches the AI top-N suggestion from the IA service using /suggest/advanced.
 * Includes an LLM-generated narrative phrase.
 *
 * @param season - F1 season year (e.g. 2026)
 * @param round - Race round number
 * @param raceName - Race name (e.g. "Japanese Grand Prix") to give context to the LLM
 * @param topN - Number of drivers to return (default 5)
 * @param timeoutMs - Request timeout in ms (default 30s — LLM can be slow)
 */
export async function fetchAISuggestions(
  season: number,
  round: number,
  raceName: string,
  topN: number = 5,
  timeoutMs: number = 30000
): Promise<AISuggestions | null> {
  const aiUrl = getAiApiUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  console.log(`[aiService] Starting fetch to ${aiUrl}/suggest/advanced for season=${season} round=${round} race_name="${raceName}"`);

  const isFutureSeason = season > 2024;

  const mockEntries = isFutureSeason
    ? [
        { driver_id: "830", qual_pos: 1, grid: 1 }, // Verstappen
        { driver_id: "846", qual_pos: 2, grid: 2 }, // Norris
        { driver_id: "844", qual_pos: 3, grid: 3 }, // Leclerc
        { driver_id: "832", qual_pos: 4, grid: 4 }, // Sainz
        { driver_id: "1", qual_pos: 5, grid: 5 },   // Hamilton
        { driver_id: "847", qual_pos: 6, grid: 6 }, // Russell
        { driver_id: "857", qual_pos: 7, grid: 7 }, // Piastri
        { driver_id: "815", qual_pos: 8, grid: 8 }, // Perez
        { driver_id: "4", qual_pos: 9, grid: 9 },   // Alonso
        { driver_id: "840", qual_pos: 10, grid: 10 },// Stroll
      ]
    : undefined;

  try {
    const res = await fetch(`${aiUrl}/suggest/advanced`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: "mobile_app",
        season: season,
        round: round,
        top_n: topN,
        entries: mockEntries,
        race_name: raceName,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      console.warn(`[aiService] /suggest/advanced returned ${res.status}`);
      return null;
    }

    const data = await res.json();
    console.log(`[aiService] Success: received ${data?.items?.length} items.`);
    return {
      items: (data.items || []) as AISuggestItem[],
      narrative: data.narrative ?? null,
    };
  } catch (err: any) {
    clearTimeout(timer);
    if (err?.name === "AbortError") {
      console.warn("[aiService] Request timed out");
    } else {
      console.warn("[aiService] Error fetching AI suggestions:", err?.message);
    }
    return null;
  }
}
