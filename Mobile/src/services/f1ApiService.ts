/**
 * Service pour l'API f1api.dev - pilotes, équipes, calendrier des courses.
 * Les images (circuits, logos) restent locales via circuitAssets et teamLogos.
 */

import { Race, QualifyingDriver, Team } from "../data/mockData";
import { getCircuitImage } from "../utils/circuitAssets";

const BASE_URL = "https://f1api.dev/api";

// Types de réponse API
export interface F1ApiDriver {
  driverId: string;
  name: string;
  surname: string;
  nationality: string;
  number: number;
  shortName: string;
  teamId: string;
}

export interface F1ApiTeam {
  teamId: string;
  teamName: string;
  teamNationality: string;
}

export interface F1ApiScheduleItem {
  date: string | null;
  time: string | null;
}

export interface F1ApiCircuit {
  circuitId: string;
  circuitName: string;
  country: string;
  city: string;
  circuitLength?: string;
}

export interface F1ApiRace {
  raceId: string;
  raceName: string;
  round: number;
  laps: number | null;
  schedule: {
    race: F1ApiScheduleItem;
    qualy: F1ApiScheduleItem;
    fp1: F1ApiScheduleItem;
    fp2: F1ApiScheduleItem;
    fp3: F1ApiScheduleItem;
    sprintQualy: F1ApiScheduleItem;
    sprintRace: F1ApiScheduleItem;
  };
  circuit: F1ApiCircuit;
}

export interface F1ApiRacesResponse {
  races: F1ApiRace[];
  season: number;
}

export interface F1ApiDriversResponse {
  drivers: F1ApiDriver[];
  season: number;
}

export interface F1ApiTeamsResponse {
  teams: F1ApiTeam[];
  season: number;
}

const COUNTRY_TO_FLAG: Record<string, string> = {
  "Great Britain": "🇬🇧",
  UK: "🇬🇧",
  Netherlands: "🇳🇱",
  Australia: "🇦🇺",
  Monaco: "🇲🇨",
  Spain: "🇪🇸",
  Germany: "🇩🇪",
  Italy: "🇮🇹",
  Thailand: "🇹🇭",
  France: "🇫🇷",
  Mexico: "🇲🇽",
  Canada: "🇨🇦",
  Finland: "🇫🇮",
  Japan: "🇯🇵",
  China: "🇨🇳",
  Brazil: "🇧🇷",
  Argentina: "🇦🇷",
  "New Zealand": "🇳🇿",
  NZ: "🇳🇿",
  Belgium: "🇧🇪",
  Hungary: "🇭🇺",
  Austria: "🇦🇹",
  "Saudi Arabia": "🇸🇦",
  "United States": "🇺🇸",
  Bahrain: "🇧🇭",
  "United Arab Emirates": "🇦🇪",
  Qatar: "🇶🇦",
  Azerbaijan: "🇦🇿",
  Singapore: "🇸🇬",
  Switzerland: "🇨🇭",
};

function getCountryCode(country: string): string {
  const codes: Record<string, string> = {
    "Great Britain": "GB",
    UK: "GB",
    Netherlands: "NL",
    Australia: "AU",
    Monaco: "MC",
    Spain: "ES",
    Germany: "DE",
    Italy: "IT",
    Thailand: "TH",
    France: "FR",
    Mexico: "MX",
    Canada: "CA",
    Finland: "FI",
    Japan: "JP",
    China: "CN",
    Brazil: "BR",
    Argentina: "AR",
    "New Zealand": "NZ",
    Belgium: "BE",
    Hungary: "HU",
    Austria: "AT",
  };
  return codes[country] || country.slice(0, 2).toUpperCase();
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`F1 API error: ${res.status}`);
  return res.json();
}

/** Extrait HH:MM depuis "15:00:00Z" ou "2024-03-24T15:00:00Z" */
function formatTimeFromApi(t: string | null | undefined): string | undefined {
  if (!t) return undefined;
  const withTime = t.includes("T") ? t.split("T")[1] : t;
  if (!withTime) return undefined;
  const match = withTime.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : undefined;
}

/** Récupère le calendrier des courses pour une saison */
export async function getSeasonRaces(year: number): Promise<Race[]> {
  const data = await fetchJson<F1ApiRacesResponse>(`${BASE_URL}/${year}`);
  const races = data.races || (data as any).race || [];
  const list = Array.isArray(races) ? races : [races];

  return list.map((r: F1ApiRace) => {
    const raceDate = r.schedule?.race?.date || "";
    const raceTime = r.schedule?.race?.time || "";
    const now = new Date();
    const date = new Date(raceDate);
    let status: "upcoming" | "live" | "finished" = "upcoming";
    if (date < now) status = "finished";
    else if (date.toDateString() === now.toDateString()) status = "live";

    const timeStr = formatTimeFromApi(raceTime);
    const rawLen = r.circuit?.circuitLength;
    let circuitLengthKm = 0;
    if (rawLen) {
      const num = parseFloat(
        String(rawLen).replace("km", "").replace(",", "."),
      );
      circuitLengthKm = num > 100 ? num / 1000 : num;
    }

    const isSprint = !!(
      r.schedule?.sprintQualy?.date && r.schedule?.sprintRace?.date
    );

    return {
      id: r.raceId,
      name: r.raceName || `GP ${r.circuit?.country || "?"}`,
      circuit: r.circuit?.circuitName || "",
      country: r.circuit?.country || "",
      date: raceDate,
      distance: circuitLengthKm * (r.laps || 0) || 305,
      laps: r.laps || 0,
      status,
      time: timeStr,
      circuitImage: getCircuitImage(r.circuit?.circuitId),
      isSprintWeekend: isSprint,
      schedule: {
        sprintQualifying: r.schedule?.sprintQualy?.date
          ? { date: r.schedule.sprintQualy.date, time: formatTimeFromApi(r.schedule.sprintQualy.time) }
          : undefined,
        sprint: r.schedule?.sprintRace?.date
          ? { date: r.schedule.sprintRace.date, time: formatTimeFromApi(r.schedule.sprintRace.time) }
          : undefined,
        qualifying: r.schedule?.qualy?.date
          ? { date: r.schedule.qualy.date, time: formatTimeFromApi(r.schedule.qualy.time) }
          : undefined,
        race: {
          date: raceDate,
          time: timeStr,
        },
      },
    } as Race;
  });
}

const TEAM_ID_TO_NAME: Record<string, string> = {
  red_bull: "Red Bull Racing",
  mercedes: "Mercedes AMG",
  ferrari: "Ferrari",
  mclaren: "McLaren",
  aston_martin: "Aston Martin",
  alpine: "Alpine",
  rb: "Racing Bulls",
  haas: "Haas F1 Team",
  williams: "Williams",
  sauber: "Sauber",
  audi: "Audi F1 Team",
  cadillac: "Cadillac F1 Team",
};

const TEAM_COLORS: Record<string, string> = {
  red_bull: "#002D5C",
  mercedes: "#00D2BE",
  ferrari: "#DC0000",
  mclaren: "#FF8700",
  aston_martin: "#006F62",
  alpine: "#0090FF",
  rb: "#2B6CB4",
  haas: "#FFFFFF",
  williams: "#005AFF",
  sauber: "#006F62",
  audi: "#BB0A30",
  cadillac: "#2D2D2D",
};

/** Numéros F1 permanents - override quand l'API renvoie des valeurs incorrectes (ex: champion = 1) */
const DRIVER_NUMBER_OVERRIDE: Record<string, number> = {
  max_verstappen: 1,
  verstappen: 1,
};

/** Récupère les pilotes pour une saison donnée (ex: 2026) */
export async function getSeasonDrivers(
  year: number,
): Promise<QualifyingDriver[]> {
  const data = await fetchJson<F1ApiDriversResponse>(
    `${BASE_URL}/${year}/drivers`,
  );
  const drivers = data.drivers || [];

  return drivers.map((d: F1ApiDriver) => {
    const override = DRIVER_NUMBER_OVERRIDE[d.driverId];
    return {
      id: d.driverId,
      fullName: `${d.name} ${d.surname.toUpperCase()}`,
      country: d.nationality,
      countryCode: getCountryCode(d.nationality),
      teamId: d.teamId,
      teamName: TEAM_ID_TO_NAME[d.teamId] || d.teamId.replace(/_/g, " "),
      number: override ?? d.number,
    };
  });
}

/** Récupère les équipes pour une saison donnée (ex: 2026) */
export async function getSeasonTeams(year: number): Promise<Team[]> {
  const data = await fetchJson<F1ApiTeamsResponse>(`${BASE_URL}/${year}/teams`);
  const teams = data.teams || [];

  return teams.map((t: F1ApiTeam) => ({
    id: t.teamId,
    name: t.teamName.replace(/ Formula 1 Team$/, "").replace(/ F1 Team$/, ""),
    description: `Équipe ${t.teamNationality}`,
    color: TEAM_COLORS[t.teamId] || "#888888",
    members: 0,
  }));
}

/** Récupère la prochaine course */
export async function getNextRaceFromApi(): Promise<Race | null> {
  try {
    const data = await fetchJson<{ race: F1ApiRace[] }>(
      `${BASE_URL}/current/next`,
    );
    const races = data.race || (data as any).races || [];
    const r = Array.isArray(races) ? races[0] : races;
    if (!r) return null;

    const raceDate = r.schedule?.race?.date || "";
    const raceTime = r.schedule?.race?.time || "";
    const timeStr = formatTimeFromApi(raceTime);
    const rawLen = r.circuit?.circuitLength;
    let circuitLengthKm = 0;
    if (rawLen) {
      const num = parseFloat(
        String(rawLen).replace("km", "").replace(",", "."),
      );
      circuitLengthKm = num > 100 ? num / 1000 : num;
    }

    const isSprint = !!(
      r.schedule?.sprintQualy?.date && r.schedule?.sprintRace?.date
    );

    return {
      id: r.raceId,
      name: r.raceName || `GP ${r.circuit?.country || "?"}`,
      circuit: r.circuit?.circuitName || "",
      country: r.circuit?.country || "",
      date: raceDate,
      distance: circuitLengthKm * (r.laps || 0) || 305,
      laps: r.laps || 0,
      status: "upcoming" as const,
      time: timeStr,
      circuitImage: getCircuitImage(r.circuit?.circuitId),
      isSprintWeekend: isSprint,
      schedule: {
        sprintQualifying: r.schedule?.sprintQualy?.date
          ? { date: r.schedule.sprintQualy.date, time: formatTimeFromApi(r.schedule.sprintQualy.time) }
          : undefined,
        sprint: r.schedule?.sprintRace?.date
          ? { date: r.schedule.sprintRace.date, time: formatTimeFromApi(r.schedule.sprintRace.time) }
          : undefined,
        qualifying: r.schedule?.qualy?.date
          ? { date: r.schedule.qualy.date, time: formatTimeFromApi(r.schedule.qualy.time) }
          : undefined,
        race: { date: raceDate, time: timeStr },
      },
    } as Race;
  } catch {
    return null;
  }
}
