/**
 * Service pour récupérer les résultats des sessions (Qualif, Sprint, Course)
 * via l'API OpenF1 - session_result, starting_grid
 * Les résultats sont mis en cache persistant pour éviter les appels API répétés.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Race, RaceStage } from "../data/mockData";

const BASE_URL = "https://api.openf1.org/v1";
const CACHE_VERSION = "v2";
const SESSION_RESULTS_CACHE_PREFIX = `session_results_${CACHE_VERSION}:`;
const STARTING_GRID_CACHE_PREFIX = `starting_grid_${CACHE_VERSION}:`;

const STAGE_TO_SESSION_TYPE: Record<RaceStage, string> = {
  sprint_qualifying: "Sprint Qualifying",
  sprint: "Sprint",
  qualifying: "Qualifying",
  race: "Race",
};

/** Mapping pays f1api.dev -> OpenF1 country_name */
const COUNTRY_MAP: Record<string, string> = {
  "Arabie Saoudite": "Saudi Arabia",
  "Arabie saoudite": "Saudi Arabia",
  Australie: "Australia",
  "Émirats Arabes Unis": "United Arab Emirates",
  "Émirats arabes unis": "United Arab Emirates",
  "Grande-Bretagne": "Great Britain",
  "Royaume-Uni": "Great Britain",
  "United Kingdom": "Great Britain",
  "Pays-Bas": "Netherlands",
  Belgique: "Belgium",
  Mexique: "Mexico",
  Brésil: "Brazil",
  Japon: "Japan",
  Chine: "China",
  China: "China",
  Singapour: "Singapore",
  Qatar: "Qatar",
  Autriche: "Austria",
  Italie: "Italy",
  Espagne: "Spain",
  Allemagne: "Germany",
  "États-Unis": "United States",
  "United States": "United States",
};

export interface SessionResultItem {
  position: number;
  driverNumber: number;
  name: string;
  team: string;
  id: string;
  /** Affichage colonne droite: "Leader", "+1.234s", "24 tours", "1:16.732" */
  rightColumn: string;
  status?: "racing" | "finished" | "dnf" | "dns" | "dsq" | "dnq";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson<T>(url: string, retries = 3): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    // 404 = pas de données disponibles pour cet endpoint/session (normal hors course)
    if (res.status === 404) return [] as unknown as T;
    if (res.status === 429 && attempt < retries) {
      const waitMs = Math.min(2000 * (attempt + 1), 10000);
      await sleep(waitMs);
      continue;
    }
    throw new Error(`OpenF1 error: ${res.status}`);
  }
  throw new Error("OpenF1 error: 429");
}

function formatLapTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = (seconds % 60).toFixed(3);
  return `${m}:${s.padStart(6, "0")}`;
}

function normalizeCountry(country: string): string {
  return COUNTRY_MAP[country] || country;
}

async function loadCachedSessionResults(
  raceId: string,
  stage: RaceStage,
): Promise<SessionResultItem[] | null> {
  try {
    const key = `${SESSION_RESULTS_CACHE_PREFIX}${raceId}_${stage}`;
    const json = await AsyncStorage.getItem(key);
    if (!json) return null;
    const data = JSON.parse(json) as SessionResultItem[];
    return Array.isArray(data) && data.length > 0 ? data : null;
  } catch {
    return null;
  }
}

async function saveCachedSessionResults(
  raceId: string,
  stage: RaceStage,
  data: SessionResultItem[],
): Promise<void> {
  try {
    const key = `${SESSION_RESULTS_CACHE_PREFIX}${raceId}_${stage}`;
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

async function loadCachedStartingGrid(
  raceId: string,
): Promise<SessionResultItem[] | null> {
  try {
    const key = `${STARTING_GRID_CACHE_PREFIX}${raceId}`;
    const json = await AsyncStorage.getItem(key);
    if (!json) return null;
    const data = JSON.parse(json) as SessionResultItem[];
    return Array.isArray(data) && data.length > 0 ? data : null;
  } catch {
    return null;
  }
}

async function saveCachedStartingGrid(
  raceId: string,
  data: SessionResultItem[],
): Promise<void> {
  try {
    const key = `${STARTING_GRID_CACHE_PREFIX}${raceId}`;
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

export async function getMeetingKey(race: Race): Promise<number | null> {
  try {
    const match = race.id.match(/^race-(\d+)$/);
    if (match) return parseInt(match[1], 10);

    const year = new Date(race.date).getFullYear();
    const raceDateMs = new Date(race.date).getTime();
    const country = normalizeCountry(race.country);

    const urlWithCountry = `${BASE_URL}/meetings?year=${year}&country_name=${encodeURIComponent(country)}`;
    let data: any[] | null = null;
    try {
      data = await fetchJson<any[]>(urlWithCountry);
    } catch {
      // Fallback: recherche par année uniquement
    }
    if (!Array.isArray(data) || data.length === 0) {
      try {
        data = await fetchJson<any[]>(`${BASE_URL}/meetings?year=${year}`);
      } catch {
        return null;
      }
    }
    if (!Array.isArray(data) || data.length === 0) return null;

    const best = data.reduce((acc, m) => {
      const meetingDate = new Date(m.date_start || m.date_end || 0).getTime();
      const accDate = new Date(acc.date_start || acc.date_end || 0).getTime();
      return Math.abs(meetingDate - raceDateMs) < Math.abs(accDate - raceDateMs)
        ? m
        : acc;
    });
    return best.meeting_key;
  } catch {
    return null;
  }
}

export async function getSessionKey(
  meetingKey: number,
  stage: RaceStage,
): Promise<number | null> {
  try {
    const sessionName = STAGE_TO_SESSION_TYPE[stage];
    const url = `${BASE_URL}/sessions?meeting_key=${meetingKey}`;
    const sessions = await fetchJson<any[]>(url);
    if (!Array.isArray(sessions)) return null;
    // Priorité session_name : Sprint et Race ont tous deux session_type "Race",
    // il faut distinguer "Sprint" (session_name) de "Race" (session_name)
    const matchByName = sessions.find((s) => s.session_name === sessionName);
    if (matchByName) return matchByName.session_key;
    const matchByType = sessions.find((s) => s.session_type === sessionName);
    return matchByType?.session_key ?? null;
  } catch {
    return null;
  }
}

export async function getDriversForSession(
  sessionKey: number,
): Promise<Record<number, { name: string; team: string; id: string }>> {
  try {
    const url = `${BASE_URL}/drivers?session_key=${sessionKey}`;
    const drivers = await fetchJson<any[]>(url);
    const map: Record<number, { name: string; team: string; id: string }> = {};
    drivers?.forEach((d: any) => {
      if (d.driver_number) {
        map[d.driver_number] = {
          name:
            d.name_acronym ||
            d.full_name?.split(" ").pop() ||
            `#${d.driver_number}`,
          team: d.team_name || "?",
          id: d.name_acronym?.toLowerCase() || `driver-${d.driver_number}`,
        };
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function getSessionResults(
  race: Race,
  stage: RaceStage,
): Promise<SessionResultItem[] | null> {
  try {
    const cached = await loadCachedSessionResults(race.id, stage);
    if (cached) return cached;

    const meetingKey = await getMeetingKey(race);
    if (!meetingKey) return null;
    await sleep(600);

    const sessionKey = await getSessionKey(meetingKey, stage);
    if (!sessionKey) return null;
    await sleep(600);

    const driverMap = await getDriversForSession(sessionKey);
    await sleep(600);

    const url = `${BASE_URL}/session_result?session_key=${sessionKey}`;
    let results = await fetchJson<any[]>(url);
    if (!Array.isArray(results)) return null;

    const driverNumbersInResults = new Set(
      results.map((r: any) => r.driver_number),
    );
    for (const num of Object.keys(driverMap).map(Number)) {
      if (!driverNumbersInResults.has(num)) {
        results = results.concat([
          {
            driver_number: num,
            position: null,
            dnf: false,
            dns: false,
            dsq: false,
            duration: null,
            number_of_laps: 0,
          },
        ]);
      }
    }

    results.sort((a, b) => {
      const finishedA = !a.dnf && !a.dns && !a.dsq;
      const finishedB = !b.dnf && !b.dns && !b.dsq;
      if (finishedA && !finishedB) return -1;
      if (!finishedA && finishedB) return 1;

      const posA = a.position;
      const posB = b.position;
      const validA = typeof posA === "number" && posA > 0;
      const validB = typeof posB === "number" && posB > 0;

      if (validA && validB) return posA - posB;
      if (validA && !validB) return -1;
      if (!validA && validB) return 1;
      const lapsA = a.number_of_laps ?? 0;
      const lapsB = b.number_of_laps ?? 0;
      return lapsB - lapsA;
    });

    const mapped = results.map((row, index) => {
        const d = driverMap[row.driver_number] || {
          name: `#${row.driver_number}`,
          team: "?",
          id: `driver-${row.driver_number}`,
        };
        let rightColumn = "—";
        let status: "racing" | "finished" | "dnf" | "dns" | "dsq" | "dnq" =
          "finished";

        if (row.dns) {
          rightColumn = "DNS";
          status = "dns";
        } else if (row.dsq) {
          rightColumn = "DSQ";
          status = "dsq";
        } else if (row.dnf) {
          rightColumn = "DNF";
          status = "dnf";
        } else if (stage === "qualifying" || stage === "sprint_qualifying") {
          const dur = Array.isArray(row.duration)
            ? (row.duration as (number | null)[])
            : null;
          if (!dur || dur.every((v) => v == null)) {
            rightColumn = "DNQ";
            status = "dnq";
          } else {
            const lastQ =
              dur[2] != null ? 3 : dur[1] != null ? 2 : dur[0] != null ? 1 : 0;
            const bestTime =
              lastQ === 3
                ? dur[2]
                : lastQ === 2
                  ? dur[1]
                  : lastQ === 1
                    ? dur[0]
                    : null;
            rightColumn =
              bestTime != null
                ? `Q${lastQ}: ${formatLapTime(bestTime)}`
                : "DNQ";
            if (bestTime == null) status = "dnq";
          }
        } else if (stage === "sprint" && row.number_of_laps != null) {
          const gap = row.gap_to_leader;
          const gapStr =
            typeof gap === "string"
              ? gap
              : gap != null
                ? `+${Number(gap).toFixed(3)}s`
                : "";
          rightColumn =
            row.position === 1
              ? "Vainqueur"
              : gapStr
                ? `${row.number_of_laps} tours · ${gapStr}`
                : `${row.number_of_laps} tours`;
        } else if (row.position === 1) {
          rightColumn = "Vainqueur";
        } else if (row.gap_to_leader != null) {
          const gap = row.gap_to_leader;
          rightColumn =
            typeof gap === "string" ? gap : `+${Number(gap).toFixed(3)}s`;
        }

        const displayPosition =
          typeof row.position === "number" && row.position > 0
            ? row.position
            : index + 1;

        return {
          position: displayPosition,
          driverNumber: row.driver_number,
          name: d.name,
          team: d.team,
          id: d.id,
          rightColumn,
          status,
        };
      });

    await saveCachedSessionResults(race.id, stage, mapped);
    return mapped;
  } catch (e) {
    console.warn("[f1SessionResults] Error:", e);
    return null;
  }
}

/**
 * Vérifie si la course n'a pas encore démarré (date de la course dans le futur).
 * Dans ce cas, starting_grid OpenF1 est souvent vide → on utilise qualif/sprint.
 */
function isRaceNotStarted(race: Race): boolean {
  const s = race.schedule?.race;
  if (!s?.date) return false;
  const raceDate = new Date(`${s.date}T${s.time || "14:00"}:00`);
  return new Date() < raceDate;
}

/**
 * Récupère la grille de départ pour la course.
 * Priorité : résultats qualif/sprint si la course n'a pas démarré (starting_grid souvent vide),
 * sinon starting_grid OpenF1 avec fallback sur qualif/sprint.
 */
export async function getStartingGrid(
  race: Race,
): Promise<SessionResultItem[] | null> {
  try {
    const fallbackStage: RaceStage = race.isSprintWeekend ? "sprint" : "qualifying";

    // Si la course n'a pas démarré, ne pas utiliser le cache (qualif peut venir de finir)
    const useCache = !isRaceNotStarted(race);
    if (useCache) {
      const cached = await loadCachedStartingGrid(race.id);
      if (cached) return cached;
    }

    // Si la course n'a pas démarré, utiliser directement les résultats qualif/sprint
    // (starting_grid OpenF1 n'est souvent pas encore rempli)
    if (isRaceNotStarted(race)) {
      const fallback = await getSessionResults(race, fallbackStage);
      if (fallback && fallback.length > 0) {
        await saveCachedStartingGrid(race.id, fallback);
        return fallback;
      }
    }

    const meetingKey = await getMeetingKey(race);
    if (!meetingKey) return null;
    await sleep(300);

    const sessionKey = await getSessionKey(meetingKey, "race");
    if (!sessionKey) return null;
    await sleep(300);

    const driverMap = await getDriversForSession(sessionKey);
    await sleep(300);

    const url = `${BASE_URL}/starting_grid?session_key=${sessionKey}`;
    let results = await fetchJson<any[]>(url);

    if (!Array.isArray(results) || results.length === 0) {
      const fallback = await getSessionResults(race, fallbackStage);
      if (fallback && fallback.length > 0) {
        await saveCachedStartingGrid(race.id, fallback);
        return fallback;
      }
      return null;
    }

    results.sort((a, b) => (a.position ?? 99) - (b.position ?? 99));

    const mapped = results.map((row) => {
      const d = driverMap[row.driver_number] || {
        name: `#${row.driver_number}`,
        team: "?",
        id: `driver-${row.driver_number}`,
      };
      const rightColumn =
        row.lap_duration != null
          ? formatLapTime(row.lap_duration)
          : "—";
      return {
        position: row.position ?? 0,
        driverNumber: row.driver_number,
        name: d.name,
        team: d.team,
        id: d.id,
        rightColumn,
        status: "finished" as const,
      };
    });

    await saveCachedStartingGrid(race.id, mapped);
    return mapped;
  } catch (e) {
    console.warn("[f1SessionResults] getStartingGrid Error:", e);
    try {
      const fallbackStage: RaceStage = race.isSprintWeekend ? "sprint" : "qualifying";
      return await getSessionResults(race, fallbackStage);
    } catch {
      return null;
    }
  }
}
