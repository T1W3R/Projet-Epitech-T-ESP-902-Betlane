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
  favoriteTeam?: string;
  avatarColor?: string;
  rank: number;
  isCurrentUser: boolean;
  correctBets?: number;
  totalBets?: number;
  racesPlayed?: number;
  raceBreakdown?: Array<{
    race_id: string;
    stage: string;
    points: number;
    bets_count: number;
    correct_bets: number;
  }>;
};

export type SeasonLeaderboardResponse = {
  team_id: string;
  season: string | null;
  team: {
    id: string;
    name: string;
    members_count: number;
    total_points_global: number;
  };
  ranking: Array<{
    rank: number;
    user_id: string;
    display_name: string;
    email: string;
    avatar_url: string | null;
    favorite_team: string | null;
    total_bets: number;
    correct_bets: number;
    refunded_bets: number;
    zero_point_bets: number;
    joker_bets: number;
    all_in_bets: number;
    safe_bets: number;
    base_points_total: number;
    final_points_total: number;
    races_played: number;
    avg_pick_rate: number | null;
    is_current_user: boolean;
    race_breakdown: Array<{
      race_id: string;
      stage: string;
      points: number;
      bets_count: number;
      correct_bets: number;
    }>;
  }>;
};

export async function getSeasonLeaderboard(
  teamId: string,
  season?: string,
): Promise<{ data: SeasonLeaderboardResponse | null; error: string | null }> {
  const params = new URLSearchParams({ team_id: teamId });
  if (season) params.set("season", season);
  return db.query<SeasonLeaderboardResponse>(
    `/api/betlane-results/season-leaderboard?${params.toString()}`,
  );
}

export async function getLeaderboard(
  teamId: string,
  currentUserId: string,
  season?: string,
): Promise<LeaderboardEntry[]> {
  const { data, error } = await getSeasonLeaderboard(teamId, season);

  if (!error && data && data.ranking.length > 0) {
    return data.ranking.map((row) => ({
      id: row.user_id,
      identifier: row.display_name,
      username: row.email,
      points: row.final_points_total,
      favoriteTeam: row.favorite_team ?? undefined,
      avatarColor: getColorForTeam(row.favorite_team ?? undefined),
      rank: row.rank,
      isCurrentUser: row.is_current_user,
      correctBets: row.correct_bets,
      totalBets: row.total_bets,
      racesPlayed: row.races_played,
      raceBreakdown: row.race_breakdown,
    }));
  }

  // Fallback sur team_members.points si le nouvel endpoint échoue ou retourne vide
  const { data: members, error: membersError } = await db.query<
    Array<{ user_id: string; points: number }>
  >(
    `/data/team_members?team_id=eq.${teamId}&select=user_id,points&order=points.desc`,
  );
  if (membersError) throw new Error(membersError);
  if (!members || members.length === 0) return [];

  const userIds = members.map((m) => m.user_id).join(",");
  const { data: profiles } = await db.query<
    Array<{
      id: string;
      display_name: string;
      email: string;
      avatar_url: string;
      favorite_team: string;
    }>
  >(`/data/profiles?id=in.(${userIds})`);

  const profilesMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  return members.map((member, index) => {
    const profile = profilesMap.get(member.user_id);
    const identifier =
      profile?.display_name || profile?.email?.split("@")[0] || "Unknown";
    return {
      id: member.user_id,
      identifier,
      username: profile?.email || "",
      points: member.points || 0,
      favoriteTeam: profile?.favorite_team,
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
