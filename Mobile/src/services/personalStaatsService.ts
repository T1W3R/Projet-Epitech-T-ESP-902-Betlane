import { mockTeams, teamMembers } from "../data/mockData";
import { PersonalStats } from "../types/stats";

const CURRENT_USER_ID = "user1";
const CURRENT_USER_TEAM_ID = "1";

export async function getPersonalStats(): Promise<PersonalStats> {
  const userData = teamMembers[CURRENT_USER_TEAM_ID]?.find(
    (member) => member.id === CURRENT_USER_ID
  ) || {
    id: CURRENT_USER_ID,
    username: "utilisateur",
    identifier: "USR",
    todayPoints: 0,
    weekPoints: 53,
    monthPoints: 180,
  };

  const currentTeam = mockTeams.find((team) => team.id === CURRENT_USER_TEAM_ID);

  const totalBets = 28;
  const wonBets = 19;
  const currentStreak = 4;

  return {
    userId: CURRENT_USER_ID,
    teamId: CURRENT_USER_TEAM_ID,
    username: userData.username,
    identifier: userData.identifier,
    todayPoints: userData.todayPoints,
    weekPoints: userData.weekPoints,
    monthPoints: userData.monthPoints,
    seasonPoints: userData.monthPoints * 2,
    totalBets,
    wonBets,
    currentStreak,
    teamName: currentTeam?.name || "Aucune écurie",
    teamColor: currentTeam?.color || "#666666",
    teamMembersCount: currentTeam?.members || 0,
  };
}