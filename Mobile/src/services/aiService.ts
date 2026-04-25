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
  timeoutMs: number = 30000,
): Promise<AISuggestions | null> {
  const aiUrl = getAiApiUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  console.log(
    `[aiService] Starting fetch to ${aiUrl}/suggest/advanced for season=${season} round=${round} race_name="${raceName}"`,
  );

  try {
    const res = await fetch(`${aiUrl}/suggest/advanced`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: "mobile_app",
        season: season,
        round: round,
        top_n: topN,
        race_name: raceName,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      if (res.status === 503) {
        console.warn(
          "[aiService] /suggest/advanced indisponible (modèles non chargés côté IA)",
        );
      } else {
        console.warn(`[aiService] /suggest/advanced returned ${res.status}`);
      }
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
