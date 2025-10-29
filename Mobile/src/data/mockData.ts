export interface Team {
  id: string;
  name: string;
  description: string;
  logo?: string;
  color: string;
  members: number;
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
}

export interface Driver {
  id: string;
  name: string;
  team: string;
  position: number;
  points: number;
  fastestLap?: string;
  status: "racing" | "finished" | "dnf";
  logoUrl?: string;
}

export interface QualifyingDriver {
  id: string;
  fullName: string;
  country: string;
  countryCode: string;
  session: "Q1" | "Q2" | "Q3";
  teamId: string;
  teamName: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  content: string;
  timestamp: string;
  type: "text" | "audio";
  teamId: string;
}

export const mockTeams: Team[] = [
  {
    id: "1",
    name: "Red Bull Racing",
    description: "Équipe autrichienne de Formule 1",
    color: "#D11C20",
    members: 45,
  },
  {
    id: "2",
    name: "Mercedes AMG",
    description: "Équipe allemande leader du championnat",
    color: "#00D2BE",
    members: 52,
  },
  {
    id: "3",
    name: "Ferrari",
    description: "Équipe italienne historique",
    color: "#DC0000",
    members: 38,
  },
  {
    id: "4",
    name: "McLaren",
    description: "Équipe britannique traditionnelle",
    color: "#FF8700",
    members: 41,
  },
  {
    id: "5",
    name: "Aston Martin",
    description: "Équipe britannique émergente",
    color: "#006F62",
    members: 35,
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

export const allRaces: Race[] = [
  {
    id: "bahrain",
    name: "GP de Bahreïn",
    circuit: "Circuit International de Bahreïn",
    country: "Bahreïn",
    date: "2024-03-02",
    distance: 308.238,
    laps: 57,
    status: "finished",
  },
  {
    id: "saudi-arabia",
    name: "GP d'Arabie Saoudite",
    circuit: "Circuit de Jeddah",
    country: "Arabie Saoudite",
    date: "2024-03-09",
    distance: 308.45,
    laps: 50,
    status: "finished",
  },
  {
    id: "australia",
    name: "GP d'Australie",
    circuit: "Circuit Albert Park",
    country: "Australie",
    date: "2024-03-24",
    distance: 307.574,
    laps: 58,
    status: "finished",
  },
  {
    id: "japan",
    name: "GP du Japon",
    circuit: "Circuit de Suzuka",
    country: "Japon",
    date: "2024-04-07",
    distance: 307.471,
    laps: 53,
    status: "finished",
  },
  {
    id: "china",
    name: "GP de Chine",
    circuit: "Circuit International de Shanghai",
    country: "Chine",
    date: "2024-04-21",
    distance: 305.066,
    laps: 56,
    status: "finished",
  },
  {
    id: "miami",
    name: "GP de Miami",
    circuit: "Circuit International de Miami",
    country: "États-Unis",
    date: "2024-05-05",
    distance: 308.326,
    laps: 57,
    status: "finished",
  },
  {
    id: "emilia-romagna",
    name: "GP d'Émilie-Romagne",
    circuit: "Circuit d'Imola",
    country: "Italie",
    date: "2024-05-19",
    distance: 309.049,
    laps: 63,
    status: "finished",
  },
  {
    id: "monaco",
    name: "GP de Monaco",
    circuit: "Circuit de Monaco",
    country: "Monaco",
    date: "2024-05-26",
    distance: 260.286,
    laps: 78,
    status: "finished",
  },
  {
    id: "canada",
    name: "GP du Canada",
    circuit: "Circuit Gilles-Villeneuve",
    country: "Canada",
    date: "2024-06-09",
    distance: 305.27,
    laps: 70,
    status: "finished",
  },
  {
    id: "spain",
    name: "GP d'Espagne",
    circuit: "Circuit de Barcelone",
    country: "Espagne",
    date: "2024-06-23",
    distance: 307.104,
    laps: 66,
    status: "finished",
  },
  {
    id: "austria",
    name: "GP d'Autriche",
    circuit: "Red Bull Ring",
    country: "Autriche",
    date: "2024-07-07",
    distance: 306.452,
    laps: 71,
    status: "finished",
  },
  {
    id: "great-britain",
    name: "GP de Grande-Bretagne",
    circuit: "Circuit de Silverstone",
    country: "Grande-Bretagne",
    date: "2024-07-14",
    distance: 306.198,
    laps: 52,
    status: "finished",
  },
  {
    id: "hungary",
    name: "GP de Hongrie",
    circuit: "Hungaroring",
    country: "Hongrie",
    date: "2024-07-28",
    distance: 306.63,
    laps: 70,
    status: "finished",
  },
  {
    id: "belgium",
    name: "GP de Belgique",
    circuit: "Circuit de Spa-Francorchamps",
    country: "Belgique",
    date: "2024-08-04",
    distance: 308.052,
    laps: 44,
    status: "finished",
  },
  {
    id: "netherlands",
    name: "GP des Pays-Bas",
    circuit: "Circuit Zandvoort",
    country: "Pays-Bas",
    date: "2024-08-25",
    distance: 306.587,
    laps: 72,
    status: "finished",
  },
  {
    id: "italy",
    name: "GP d'Italie",
    circuit: "Circuit de Monza",
    country: "Italie",
    date: "2024-09-01",
    distance: 306.72,
    laps: 53,
    status: "finished",
  },
  {
    id: "azerbaijan",
    name: "GP d'Azerbaïdjan",
    circuit: "Circuit de Bakou",
    country: "Azerbaïdjan",
    date: "2024-09-15",
    distance: 306.049,
    laps: 51,
    status: "finished",
  },
  {
    id: "singapore",
    name: "GP de Singapour",
    circuit: "Circuit urbain de Marina Bay",
    country: "Singapour",
    date: "2024-09-22",
    distance: 308.706,
    laps: 62,
    status: "finished",
  },
  {
    id: "united-states",
    name: "GP des États-Unis",
    circuit: "Circuit des Amériques",
    country: "États-Unis",
    date: "2024-10-20",
    distance: 308.405,
    laps: 56,
    status: "finished",
  },
  {
    id: "mexico",
    name: "GP du Mexique",
    circuit: "Autódromo Hermanos Rodríguez",
    country: "Mexique",
    date: "2024-10-27",
    distance: 305.879,
    laps: 71,
    status: "live",
  },
  {
    id: "brazil",
    name: "GP du Brésil",
    circuit: "Autódromo José Carlos Pace",
    country: "Brésil",
    date: "2024-11-03",
    distance: 305.909,
    laps: 71,
    status: "upcoming",
  },
  {
    id: "las-vegas",
    name: "GP de Las Vegas",
    circuit: "Circuit de Las Vegas",
    country: "États-Unis",
    date: "2024-11-23",
    distance: 309.958,
    laps: 50,
    status: "upcoming",
  },
  {
    id: "qatar",
    name: "GP du Qatar",
    circuit: "Circuit International de Losail",
    country: "Qatar",
    date: "2024-12-01",
    distance: 308.611,
    laps: 57,
    status: "upcoming",
  },
  {
    id: "abu-dhabi",
    name: "GP d'Abou Dhabi",
    circuit: "Circuit Yas Marina",
    country: "Émirats Arabes Unis",
    date: "2024-12-08",
    distance: 306.183,
    laps: 58,
    status: "upcoming",
  },
];

const countryFlags: Record<string, string> = {
  UK: "🇬🇧",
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
};

export const qualifyingDrivers: QualifyingDriver[] = [
  {
    id: "norris",
    fullName: "Lando NORRIS",
    country: "UK",
    countryCode: "GB",
    session: "Q3",
    teamId: "4",
    teamName: "McLaren",
  },
  {
    id: "russell",
    fullName: "George RUSSEL",
    country: "UK",
    countryCode: "GB",
    session: "Q3",
    teamId: "2",
    teamName: "Mercedes AMG",
  },
  {
    id: "tsunoda",
    fullName: "Yuki TSUNODA",
    country: "Japan",
    countryCode: "JP",
    session: "Q3",
    teamId: "1",
    teamName: "Red Bull Racing",
  },
  {
    id: "ocon",
    fullName: "Esteban OCON",
    country: "France",
    countryCode: "FR",
    session: "Q3",
    teamId: "3",
    teamName: "Ferrari",
  },
  {
    id: "lawson",
    fullName: "Liam LAWSON",
    country: "Australia",
    countryCode: "AU",
    session: "Q3",
    teamId: "1",
    teamName: "Red Bull Racing",
  },
  {
    id: "leclerc",
    fullName: "Charles LECLERC",
    country: "Monaco",
    countryCode: "MC",
    session: "Q3",
    teamId: "3",
    teamName: "Ferrari",
  },
  {
    id: "albon",
    fullName: "Alexander ALBON",
    country: "Thailand",
    countryCode: "TH",
    session: "Q3",
    teamId: "5",
    teamName: "Aston Martin",
  },
  {
    id: "piastri",
    fullName: "Oscar PIASTRI",
    country: "Australia",
    countryCode: "AU",
    session: "Q3",
    teamId: "4",
    teamName: "McLaren",
  },
  {
    id: "alonso",
    fullName: "Fernando ALONSO",
    country: "Spain",
    countryCode: "ES",
    session: "Q3",
    teamId: "5",
    teamName: "Aston Martin",
  },
  {
    id: "stroll",
    fullName: "Lance STROLL",
    country: "Canada",
    countryCode: "CA",
    session: "Q3",
    teamId: "5",
    teamName: "Aston Martin",
  },
  {
    id: "bottas",
    fullName: "Valtteri BOTTAS",
    country: "Finland",
    countryCode: "FI",
    session: "Q2",
    teamId: "2",
    teamName: "Mercedes AMG",
  },
  {
    id: "perez",
    fullName: "Sergio PEREZ",
    country: "Mexico",
    countryCode: "MX",
    session: "Q2",
    teamId: "1",
    teamName: "Red Bull Racing",
  },
  {
    id: "verstappen",
    fullName: "Max VERSTAPPEN",
    country: "Netherlands",
    countryCode: "NL",
    session: "Q3",
    teamId: "1",
    teamName: "Red Bull Racing",
  },
  {
    id: "hamilton",
    fullName: "Lewis HAMILTON",
    country: "UK",
    countryCode: "GB",
    session: "Q3",
    teamId: "2",
    teamName: "Mercedes AMG",
  },
  {
    id: "sainz",
    fullName: "Carlos SAINZ",
    country: "Spain",
    countryCode: "ES",
    session: "Q3",
    teamId: "3",
    teamName: "Ferrari",
  },
];

export const getQualifyingDriversByTeam = (
  teamId: string
): QualifyingDriver[] => {
  return qualifyingDrivers.filter((driver) => driver.teamId === teamId);
};

export const getCountryFlag = (country: string): string => {
  return countryFlags[country] || "🏁";
};

export const chatMessages: Record<string, ChatMessage[]> = {
  "1": [
    {
      id: "msg1",
      senderId: "user1",
      senderName: "Alex",
      content: "Bonjour à tous ! Comment se sont passés les essais libres ?",
      timestamp: "10:30",
      type: "text",
      teamId: "1",
    },
    {
      id: "msg2",
      senderId: "user2",
      senderName: "Thomas",
      content: "Tout s'est bien passé, la voiture est au point",
      timestamp: "10:32",
      type: "text",
      teamId: "1",
    },
    {
      id: "msg3",
      senderId: "user3",
      senderName: "Marie",
      content: "Parfait, on va faire une bonne qualification",
      timestamp: "10:35",
      type: "text",
      teamId: "1",
    },
    {
      id: "msg4",
      senderId: "user4",
      senderName: "Pierre",
      content: "",
      timestamp: "10:40",
      type: "audio",
      teamId: "1",
    },
    {
      id: "msg5",
      senderId: "user1",
      senderName: "Alex",
      content: "Merci pour l'update audio !",
      timestamp: "10:42",
      type: "text",
      teamId: "1",
    },
  ],
  "2": [
    {
      id: "msg6",
      senderId: "user5",
      senderName: "Jean",
      content: "Les temps sont excellents en Q1",
      timestamp: "11:00",
      type: "text",
      teamId: "2",
    },
    {
      id: "msg7",
      senderId: "user6",
      senderName: "Sophie",
      content: "Continuons sur cette lancée",
      timestamp: "11:02",
      type: "text",
      teamId: "2",
    },
  ],
  "3": [
    {
      id: "msg8",
      senderId: "user7",
      senderName: "Marco",
      content: "Discussion stratégie pour la course",
      timestamp: "09:15",
      type: "text",
      teamId: "3",
    },
  ],
  "4": [
    {
      id: "msg9",
      senderId: "user8",
      senderName: "David",
      content: "Bonne session aujourd'hui",
      timestamp: "14:20",
      type: "text",
      teamId: "4",
    },
  ],
  "5": [
    {
      id: "msg10",
      senderId: "user9",
      senderName: "Emma",
      content: "Prêts pour demain ?",
      timestamp: "16:45",
      type: "text",
      teamId: "5",
    },
  ],
};

export const getChatMessagesByTeam = (teamId: string): ChatMessage[] => {
  return chatMessages[teamId] || [];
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
  "1": [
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
  period: "today" | "week" | "month" = "week"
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
