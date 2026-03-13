import { db } from "./dbClient";

export type RankingRow = {
  team_id: string;
  bet_key: string;
  items: string[];
  updated_at: string;
};

export async function getTeamRanking(
  teamId: string,
  betKey: string,
): Promise<string[] | null> {
  const { data, error } = await db.query<{ items: string[] }>(
    `/data/team_rankings?team_id=eq.${teamId}&bet_key=eq.${betKey}&select=items&single=true`,
  );
  if (error) return null;
  return data?.items ?? null;
}

export async function saveTeamRanking(
  teamId: string,
  betKey: string,
  items: string[],
) {
  const { error } = await db.query<RankingRow>("/api/team-rankings", {
    method: "POST",
    body: JSON.stringify({
      team_id: teamId,
      bet_key: betKey,
      items,
    }),
  });
  if (error) throw new Error(error);
}

export type LeaderboardEntry = {
  id: string;
  identifier: string;
  username: string;
  points: number;
  todayPoints: number;
  weekPoints: number;
  monthPoints: number;
  avatarColor?: string;
  rank: number;
  isCurrentUser: boolean;
};

export async function getLeaderboard(
  teamId: string,
  currentUserId: string,
): Promise<LeaderboardEntry[]> {
  // 1. Get team members with points
  const { data: members, error: membersError } = await db.query<
    Array<{ user_id: string; points: number }>
  >(
    `/data/team_members?team_id=eq.${teamId}&select=user_id,points&order=points.desc`,
  );
  if (membersError) throw new Error(membersError);

  if (!members || members.length === 0) return [];

  // 2. Get profiles
  const userIds = members.map((m) => m.user_id).join(",");
  const { data: profiles, error: profilesError } = await db.query<
    Array<{
      id: string;
      display_name: string;
      email: string;
      avatar_url: string;
      favorite_team: string;
    }>
  >(`/data/profiles?id=in.(${userIds})`);

  if (profilesError) throw new Error(profilesError);

  const profilesMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  // 3. Combine and format
  return members.map((member, index) => {
    const profile = profilesMap.get(member.user_id);
    const identifier =
      profile?.display_name || profile?.email?.split("@")[0] || "Unknown";
    const points = member.points || 0;

    return {
      id: member.user_id,
      identifier,
      username: profile?.email || "",
      points,
      todayPoints: 0, // Not implemented yet
      weekPoints: 0, // Not implemented yet
      monthPoints: points, // Use total for month for now
      avatarColor: getColorForTeam(profile?.favorite_team),
      rank: index + 1,
      isCurrentUser: member.user_id === currentUserId,
    };
  });
}

function getColorForTeam(team?: string): string {
  // Simple mapping or hash
  if (!team) return "#888888";
  const colors: Record<string, string> = {
    "Red Bull": "#002D5C",
    "Ferrari": "#FF2800",
    "Mercedes": "#00D2BE",
    "McLaren": "#FF8700",
    "Aston Martin": "#006F62",
    "Alpine": "#FC92DA",
    "Williams": "#0090FF",
    "AlphaTauri": "#2B4562",
    "Alfa Romeo": "#900000",
    "Haas": "#FFFFFF",
    "Cadillac": "#2D2D2D",
  };
  return colors[team] || "#888888";
}
