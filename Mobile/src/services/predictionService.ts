import { supabase } from "./supabaseClient";

export type UserPrediction = {
  id: string;
  user_id: string;
  team_id: string;
  race_id: string;
  type: "winner" | "podium" | "top10";
  selections: string[];
  odds?: Record<string, number> | null;
  status: "pending" | "settled";
  created_at: string;
  updated_at: string;
};

export async function savePrediction(teamId: string, raceId: string, type: UserPrediction["type"], selections: string[], odds?: Record<string, number>): Promise<UserPrediction> {
  const { data, error } = await supabase.rpc("save_prediction", {
    p_team_id: teamId,
    p_race_id: raceId,
    p_type: type,
    p_selections: selections,
    p_odds: odds || null,
  });
  if (error) throw error;
  const row = data as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
    odds: (row.odds || null) as any,
  } as UserPrediction;
}

export async function getPrediction(teamId: string, raceId: string, type: UserPrediction["type"]): Promise<UserPrediction | null> {
  const { data, error } = await supabase
    .from("user_predictions")
    .select("*")
    .eq("team_id", teamId)
    .eq("race_id", raceId)
    .eq("type", type)
    .order("updated_at", { ascending: false })
    .maybeSingle();
  if (error && (error as any).code !== "PGRST116") throw error;
  if (!data) return null;
  return {
    ...(data as any),
    selections: ((data as any).selections || []) as string[],
  } as UserPrediction;
}


