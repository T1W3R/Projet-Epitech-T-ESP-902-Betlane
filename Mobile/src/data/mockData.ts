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
  time?: string;
  svg?: string;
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
    id: "australia",
    name: "GP d'Australie",
    circuit: "Albert Park Circuit",
    country: "Australie",
    date: "2026-03-08",
    distance: 306.124,
    laps: 58,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/australia.svg",
    status: "upcoming",
  },
  {
    id: "china",
    name: "GP de Chine",
    circuit: "Shanghai International Circuit",
    country: "Chine",
    date: "2026-03-15",
    distance: 305.066,
    laps: 56,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/shanghai.svg",
    status: "upcoming",
  },
  {
    id: "japan",
    name: "GP du Japon",
    circuit: "Suzuka Circuit",
    country: "Japon",
    date: "2026-03-29",
    distance: 307.771,
    laps: 53,
    time: "14:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/japan.svg",
    status: "upcoming",
  },
  {
    id: "bahrain",
    name: "GP de Bahreïn",
    circuit: "Bahrain International Circuit",
    country: "Bahreïn",
    date: "2026-04-12",
    distance: 308.238,
    laps: 57,
    time: "18:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/bahrain.svg",
    status: "upcoming",
  },
  {
    id: "saudi_arabia",
    name: "GP d'Arabie Saoudite",
    circuit: "Jeddah Corniche Circuit",
    country: "Arabie saoudite",
    date: "2026-04-19",
    distance: 308.450,
    laps: 50,
    time: "20:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/saudi_arabia.svg",
    status: "upcoming",
  },
  {
    id: "usa_miami",
    name: "GP de Miami",
    circuit: "Miami International Autodrome",
    country: "États-Unis",
    date: "2026-05-03",
    distance: 308.326,
    laps: 57,
    time: "16:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/usa_miami.svg",
    status: "upcoming",
  },
  {
    id: "canada",
    name: "GP du Canada",
    circuit: "Circuit Gilles-Villeneuve",
    country: "Canada",
    date: "2026-05-24",
    distance: 305.270,
    laps: 70,
    time: "16:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/canada.svg",
    status: "upcoming",
  },
  {
    id: "monaco",
    name: "GP de Monaco",
    circuit: "Circuit de Monaco",
    country: "Monaco",
    date: "2026-06-07",
    distance: 260.286,
    laps: 78,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/monaco.svg",
    status: "upcoming",
  },
  {
    id: "spain_barcelona",
    name: "GP de Barcelone-Catalunya",
    circuit: "Circuit de Barcelona-Catalunya",
    country: "Espagne",
    date: "2026-06-14",
    distance: 307.236,
    laps: 66,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/spain_barcelona.svg",
    status: "upcoming",
  },
  {
    id: "austria",
    name: "GP d'Autriche",
    circuit: "Red Bull Ring",
    country: "Autriche",
    date: "2026-06-28",
    distance: 306.452,
    laps: 71,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/austria.svg",
    status: "upcoming",
  },
  {
    id: "great_britain",
    name: "GP de Grande-Bretagne",
    circuit: "Silverstone Circuit",
    country: "Royaume-Uni",
    date: "2026-07-05",
    distance: 306.198,
    laps: 52,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/great_britain.svg",
    status: "upcoming",
  },
  {
    id: "belgium",
    name: "GP de Belgique",
    circuit: "Circuit de Spa-Francorchamps",
    country: "Belgique",
    date: "2026-07-19",
    distance: 308.052,
    laps: 44,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/belgium.svg",
    status: "upcoming",
  },
  {
    id: "hungary",
    name: "GP de Hongrie",
    circuit: "Hungaroring",
    country: "Hongrie",
    date: "2026-07-26",
    distance: 306.630,
    laps: 70,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/hungary.svg",
    status: "upcoming",
  },
  {
    id: "netherlands",
    name: "GP des Pays-Bas",
    circuit: "Circuit Zandvoort",
    country: "Pays-Bas",
    date: "2026-08-23",
    distance: 306.587,
    laps: 72,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/netherlands.svg",
    status: "upcoming",
  },
  {
    id: "italy",
    name: "GP d'Italie",
    circuit: "Autodromo Nazionale Monza",
    country: "Italie",
    date: "2026-09-06",
    distance: 306.720,
    laps: 53,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/italy.svg",
    status: "upcoming",
  },
  {
    id: "spain_madrid",
    name: "GP d'Espagne (Madrid)",
    circuit: "Circuito de Madring",
    country: "Espagne",
    date: "2026-09-13",
    distance: 305.000,
    laps: 56,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/spain_madrid.svg",
    status: "upcoming",
  },
  {
    id: "azerbaijan",
    name: "GP d'Azerbaïdjan",
    circuit: "Baku City Circuit",
    country: "Azerbaïdjan",
    date: "2026-09-26",
    distance: 306.049,
    laps: 51,
    time: "15:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/azerbaijan.svg",
    status: "upcoming",
  },
  {
    id: "singapore",
    name: "GP de Singapour",
    circuit: "Marina Bay Street Circuit",
    country: "Singapour",
    date: "2026-10-11",
    distance: 305.000,
    laps: 62,
    time: "20:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/singapore.svg",
    status: "upcoming",
  },
  {
    id: "usa_austin",
    name: "GP des États-Unis (Austin)",
    circuit: "Circuit of the Americas",
    country: "États-Unis",
    date: "2026-10-25",
    distance: 308.405,
    laps: 56,
    time: "14:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/usa_austin.svg",
    status: "upcoming",
  },
  {
    id: "mexico",
    name: "GP du Mexique",
    circuit: "Autódromo Hermanos Rodríguez",
    country: "Mexique",
    date: "2026-11-01",
    distance: 305.879,
    laps: 71,
    time: "14:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/mexico.svg",
    status: "upcoming",
  },
  {
    id: "brazil",
    name: "GP du Brésil",
    circuit: "Autódromo José Carlos Pace",
    country: "Brésil",
    date: "2026-11-08",
    distance: 305.909,
    laps: 71,
    time: "14:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/brazil.svg",
    status: "upcoming",
  },
  {
    id: "las_vegas",
    name: "GP de Las Vegas",
    circuit: "Las Vegas Strip Circuit",
    country: "États-Unis",
    date: "2026-11-21",
    distance: 306.000,
    laps: 50,
    time: "20:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/usa_las_vegas.svg",
    status: "upcoming",
  },
  {
    id: "qatar",
    name: "GP du Qatar",
    circuit: "Lusail International Circuit",
    country: "Qatar",
    date: "2026-11-29",
    distance: 308.611,
    laps: 57,
    time: "17:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/qatar.svg",
    status: "upcoming",
  },
  {
    id: "abu_dhabi",
    name: "GP d'Abu Dhabi",
    circuit: "Yas Marina Circuit",
    country: "Émirats arabes unis",
    date: "2026-12-06",
    distance: 306.183,
    laps: 58,
    time: "14:00",
    svg: "https://cms-cdn.zaonce.net/2023-09/abu_dhabi.svg",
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
