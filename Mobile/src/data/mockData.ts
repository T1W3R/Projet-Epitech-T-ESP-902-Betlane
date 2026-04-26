export interface Team {
  id: string;
  name: string;
  description: string;
  logo?: string;
  color: string;
  members: number;
}

/** Étapes du weekend F1 sur lesquelles on peut parier */
export type RaceStage = "sprint_qualifying" | "sprint" | "qualifying" | "race";

export interface RaceStageSchedule {
  date: string;
  time?: string;
}

export interface Race {
  id: string;
  name: string;
  circuit: string;
  country: string;
  date: string;
  distance: number;
  laps: number;
  status: "upcoming" | "live" | "finished";
  flagUrl?: string;
  time?: string;
  circuitImage?: string | number;
  /** Indique si le weekend inclut un Sprint (SQ + Sprint) */
  isSprintWeekend?: boolean;
  /** Dates des étapes pour déterminer la prochaine et les paris */
  schedule?: {
    sprintQualifying?: RaceStageSchedule;
    sprint?: RaceStageSchedule;
    qualifying?: RaceStageSchedule;
    race: RaceStageSchedule;
  };
}

/** Composé de pneu (émulateur / données live enrichies) : Soft, Medium, Hard */
export type TireCompound = "S" | "M" | "H";

export interface Driver {
  id: string;
  name: string;
  team: string;
  position: number;
  points: number;
  /** Écart au leader en secondes (points) ou texte ex. "+1 LAP" (gapDisplay) */
  gapDisplay?: string;
  fastestLap?: string;
  status: "racing" | "finished" | "dnf" | "dns" | "dsq" | "dnq";
  logoUrl?: string;
  /** Pneu actuel (ex. course émulateur : S/M/H) */
  tireCompound?: TireCompound;
}

export interface QualifyingDriver {
  id: string;
  fullName: string;
  country: string;
  countryCode: string;
  teamId: string;
  teamName: string;
  /** Numéro permanent du pilote (ex: 1, 44, 16) */
  number?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  content: string;
  timestamp: string;
  type: "text" | "audio" | "image";
  teamId: string;
  createdAt?: string;
}

/** Écuries F1 - complétées par l'API (useF1SeasonData). Fallback minimal hors ligne. */
export const mockTeams: Team[] = [
  {
    id: "red_bull",
    name: "Red Bull Racing",
    description: "",
    color: "#002D5C",
    members: 0,
  },
  {
    id: "mercedes",
    name: "Mercedes AMG",
    description: "",
    color: "#00D2BE",
    members: 0,
  },
  {
    id: "ferrari",
    name: "Ferrari",
    description: "",
    color: "#DC0000",
    members: 0,
  },
  {
    id: "mclaren",
    name: "McLaren",
    description: "",
    color: "#FF8700",
    members: 0,
  },
  {
    id: "aston_martin",
    name: "Aston Martin",
    description: "",
    color: "#006F62",
    members: 0,
  },
  {
    id: "audi",
    name: "Audi F1 Team",
    description: "",
    color: "#BB0A30",
    members: 0,
  },
  {
    id: "cadillac",
    name: "Cadillac F1 Team",
    description: "",
    color: "#2D2D2D",
    members: 0,
  },
];

export const currentRace: Race = {
  id: "mexico-2024",
  name: "GP du Mexique",
  circuit: "Autódromo Hermanos Rodríguez",
  country: "Mexique",
  date: "2024-10-27",
  distance: 305.879,
  laps: 71,
  status: "live",
};

export const raceLeaderboard: Driver[] = [
  {
    id: "ver",
    name: "VER",
    team: "Red Bull",
    position: 1,
    points: 25,
    status: "racing",
  },
  {
    id: "per",
    name: "PER",
    team: "Red Bull",
    position: 2,
    points: 18,
    status: "racing",
  },
  {
    id: "ham",
    name: "HAM",
    team: "Mercedes",
    position: 3,
    points: 15,
    status: "racing",
  },
  {
    id: "rus",
    name: "RUS",
    team: "Mercedes",
    position: 4,
    points: 12,
    status: "racing",
  },
  {
    id: "lec",
    name: "LEC",
    team: "Ferrari",
    position: 5,
    points: 10,
    status: "racing",
  },
];

/** Calendrier des courses - chargé dynamiquement via l'API (useF1SeasonData). */
export const allRaces: Race[] = [];

/** ID de la course de test pour l'émulateur de direct */
export const EMULATOR_TEST_RACE_ID = "emulator-test";

/**
 * Course de test pour l'émulateur de direct.
 * Horaires dynamiques : la course est programmée il y a 1h pour être toujours dans la fenêtre "en direct".
 */
export function getEmulatorTestRace(): Race {
  const now = new Date();
  const raceStart = new Date(now.getTime() + 60 * 60 * 1000);
  const dateStr = raceStart.toISOString().slice(0, 10);
  const timeStr = `${String(raceStart.getHours()).padStart(2, "0")}:${String(raceStart.getMinutes()).padStart(2, "0")}`;
  return {
    id: EMULATOR_TEST_RACE_ID,
    name: "Test Direct (Émulateur)",
    circuit: "Circuit de test",
    country: "Test",
    date: dateStr,
    distance: 305.879,
    laps: 71,
    status: "upcoming",
    isSprintWeekend: false,
    schedule: {
      race: { date: dateStr, time: timeStr },
    },
  };
}

const countryFlags: Record<string, string> = {
  UK: "🇬🇧",
  GB: "🇬🇧",
  "Great Britain": "🇬🇧",
  "New Zealand": "🇳🇿",
  NZ: "🇳🇿",
  Japan: "🇯🇵",
  France: "🇫🇷",
  Australia: "🇦🇺",
  Monaco: "🇲🇨",
  Mexico: "🇲🇽",
  Spain: "🇪🇸",
  Canada: "🇨🇦",
  Finland: "🇫🇮",
  Netherlands: "🇳🇱",
  Germany: "🇩🇪",
  Italy: "🇮🇹",
  Thailand: "🇹🇭",
  Denmark: "🇩🇰",
  China: "🇨🇳",
  Qatar: "🇶🇦",
  Brazil: "🇧🇷",
  Argentina: "🇦🇷",
};

/** Pilotes F1 - chargés dynamiquement via l'API (useF1SeasonData). */
export const qualifyingDrivers: QualifyingDriver[] = [];

export const getCountryFlag = (countryOrCode: string): string => {
  return countryFlags[countryOrCode?.trim() ?? ""] ?? "🏁";
};

export interface TeamMember {
  id: string;
  username: string;
  identifier: string;
  avatar?: string;
  avatarColor?: string;
  todayPoints: number;
  weekPoints: number;
  monthPoints: number;
  trend?: "up" | "down" | "neutral";
}

export const teamMembers: Record<string, TeamMember[]> = {
  red_bull: [
    {
      id: "user1",
      username: "hbrs_",
      identifier: "BAR",
      avatarColor: "#D11C20",
      todayPoints: 0,
      weekPoints: 53,
      monthPoints: 180,
      trend: "neutral",
    },
    {
      id: "user2",
      username: "northstar",
      identifier: "NOR",
      avatarColor: "#FFFFFF",
      todayPoints: 0,
      weekPoints: 48,
      monthPoints: 165,
      trend: "up",
    },
    {
      id: "user3",
      username: "tiwer",
      identifier: "TIW",
      avatarColor: "#E0E0E0",
      todayPoints: 0,
      weekPoints: 25,
      monthPoints: 142,
      trend: "down",
    },
    {
      id: "user4",
      username: "johndoe",
      identifier: "DOE",
      avatarColor: "#D1D1D1",
      todayPoints: 0,
      weekPoints: 10,
      monthPoints: 98,
      trend: "neutral",
    },
    {
      id: "user5",
      username: "janedoe",
      identifier: "JAN",
      avatarColor: "#F0F0F0",
      todayPoints: 0,
      weekPoints: 5,
      monthPoints: 87,
      trend: "neutral",
    },
    {
      id: "user6",
      username: "dupont_",
      identifier: "DUP",
      avatarColor: "#C0C0C0",
      todayPoints: 0,
      weekPoints: 0,
      monthPoints: 45,
      trend: "neutral",
    },
    {
      id: "user7",
      username: "khara",
      identifier: "DAF",
      avatarColor: "#B0B0B0",
      todayPoints: 0,
      weekPoints: 0,
      monthPoints: 32,
      trend: "neutral",
    },
  ],
};

export const getTeamMembersByTeam = (
  teamId: string,
  period: "today" | "week" | "month" = "week",
): TeamMember[] => {
  const members = teamMembers[teamId] || [];
  return members
    .map((member) => ({
      ...member,
      points:
        period === "today"
          ? member.todayPoints
          : period === "week"
            ? member.weekPoints
            : member.monthPoints,
    }))
    .sort((a, b) => (b as any).points - (a as any).points)
    .map((member, index) => ({
      ...member,
      rank: index + 1,
    }));
};
