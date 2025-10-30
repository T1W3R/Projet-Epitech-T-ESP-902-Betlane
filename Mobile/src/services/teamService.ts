import { supabase } from "./supabaseClient";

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
  const { data, error } = await supabase.rpc("create_team", {
    p_name: input.name,
    p_description: input.description ?? null,
    p_logo_id: input.logoId ?? null,
    p_is_open: input.isOpen ?? true,
  });
  if (error) throw error;
  return data as Team;
}

export async function listUserTeams(userId: string): Promise<Team[]> {
  const { data, error } = await supabase
    .from("team_members")
    .select("teams:team_id(*)")
    .eq("user_id", userId);
  if (error) throw error;
  return (data || []).map((row: any) => row.teams as Team);
}

export async function getTeamById(teamId: string): Promise<Team | null> {
  const { data, error } = await supabase.from("teams").select("*").eq("id", teamId).single();
  if (error) {
    if ((error as any).code === "PGRST116") return null;
    throw error;
  }
  return data as Team;
}

export async function joinTeam(teamId: string, userId: string) {
  const { error } = await supabase.from("team_members").insert({ team_id: teamId, user_id: userId });
  if (error) throw error;
}

export async function leaveTeam(teamId: string, userId: string) {
  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", teamId)
    .eq("user_id", userId);
  if (error) throw error;
}
