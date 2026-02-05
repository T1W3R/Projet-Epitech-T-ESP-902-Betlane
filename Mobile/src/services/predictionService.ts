import { db } from "./dbClient";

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

export async function savePrediction(
  teamId: string,
  raceId: string,
  type: UserPrediction["type"],
  selections: string[],
  odds?: Record<string, number>
): Promise<UserPrediction> {
  const { data, error } = await db.rpc<UserPrediction>("save_prediction", {
    p_team_id: teamId,
    p_race_id: raceId,
    p_type: type,
    p_selections: selections,
    p_odds: odds || null,
  });
  if (error) throw new Error(error);
  const row = data as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
    odds: (row.odds || null) as any,
  } as UserPrediction;
}

export async function getPrediction(
  teamId: string,
  raceId: string,
  type: UserPrediction["type"]
): Promise<UserPrediction | null> {
  const { data, error } = await db.query<UserPrediction[]>(
    `/data/user_predictions?team_id=eq.${teamId}&race_id=eq.${raceId}&type=eq.${type}&order=updated_at.desc&limit=1`
  );
  if (error && !error.includes("not found")) throw new Error(error);
  if (!data || data.length === 0) return null;
  const row = data[0] as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
  } as UserPrediction;
}
