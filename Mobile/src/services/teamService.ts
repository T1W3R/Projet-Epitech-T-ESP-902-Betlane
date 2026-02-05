import { db } from "./dbClient";

export type Team = {
  id: string;
  name: string;
  description: string | null;
  logo_id: string | null;
  is_open: boolean;
  owner_id: string;
  created_at: string;
};

export async function createTeam(input: {
  name: string;
  description?: string;
  logoId?: string | null;
  isOpen?: boolean;
  ownerId: string;
}): Promise<Team> {
  const { data, error } = await db.rpc<Team>("create_team", {
    p_name: input.name,
    p_description: input.description ?? null,
    p_logo_id: input.logoId ?? null,
    p_is_open: input.isOpen ?? true,
  });
  if (error) throw new Error(error);
  return data as Team;
}

export async function listUserTeams(userId: string): Promise<Team[]> {
  // 1. Get team memberships
  const { data: members, error: membersError } = await db.query<Array<{ team_id: string }>>(`/data/team_members?user_id=eq.${userId}&select=team_id`);
  if (membersError) throw new Error(membersError);
  
  if (!members || members.length === 0) return [];
  
  // 2. Get teams details
  const teamIds = members.map(m => m.team_id).join(",");
  const { data: teams, error: teamsError } = await db.query<Team[]>(`/data/teams?id=in.(${teamIds})`);
  
  if (teamsError) throw new Error(teamsError);
  return teams || [];
}

export async function getTeamById(teamId: string): Promise<Team | null> {
  const { data, error } = await db.query<Team>(`/data/teams?id=eq.${teamId}&single=true`);
  if (error && !error.includes("not found")) throw new Error(error);
  return data || null;
}

export async function joinTeam(teamId: string, userId: string) {
  const { error } = await db.from("team_members").insert({ team_id: teamId, user_id: userId });
  if (error) throw new Error(error);
}

export async function leaveTeam(teamId: string, userId: string) {
  const { error } = await db.query(`/data/team_members`, {
    method: "DELETE",
    body: JSON.stringify({ filters: [{ column: "team_id", operator: "eq", value: teamId }, { column: "user_id", operator: "eq", value: userId }] }),
  });
  if (error) throw new Error(error);
}
