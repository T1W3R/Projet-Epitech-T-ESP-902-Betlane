import { supabase } from "./supabaseClient";

export type RankingRow = {
  team_id: string;
  bet_key: string;
  items: string[];
  updated_at: string;
};

export async function getTeamRanking(teamId: string, betKey: string): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("team_rankings")
    .select("items")
    .eq("team_id", teamId)
    .eq("bet_key", betKey)
    .single();
  if (error) {
    if ((error as any).code === "PGRST116") return null;
    return null;
  }
  const items = (data as any)?.items as string[] | undefined;
  return items ?? null;
}

export async function saveTeamRanking(teamId: string, betKey: string, items: string[]) {
  const { error } = await supabase
    .from("team_rankings")
    .upsert({ team_id: teamId, bet_key: betKey, items, updated_at: new Date().toISOString() });
  if (error) throw error;
}
