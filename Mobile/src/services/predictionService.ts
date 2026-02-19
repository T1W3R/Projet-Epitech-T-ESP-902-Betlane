import { db } from "./dbClient";
import type { RaceStage } from "../data/mockData";

export type TeamPrediction = {
  id: string;
  team_id: string;
  race_id: string;
  stage: RaceStage;
  type: "winner" | "podium" | "top10";
  selections: string[];
  updated_at: string;
};

export type UserPrediction = {
  id: string;
  user_id: string;
  team_id: string;
  race_id: string;
  stage: RaceStage;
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
  stage: RaceStage,
  type: UserPrediction["type"],
  selections: string[],
  odds?: Record<string, number>
): Promise<UserPrediction> {
  const { data, error } = await db.query<UserPrediction>("/api/user-predictions", {
    method: "POST",
    body: JSON.stringify({
      team_id: teamId,
      race_id: raceId,
      stage,
      type,
      selections,
      odds: odds || null,
    }),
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
  stage: RaceStage
): Promise<UserPrediction | null> {
  const { data, error } = await db.query<UserPrediction[]>(
    `/data/user_predictions?team_id=eq.${teamId}&race_id=eq.${raceId}&stage=eq.${stage}&order=updated_at.desc&limit=1`
  );
  if (error && !error.includes("not found")) throw new Error(error);
  if (!data || data.length === 0) return null;
  const row = data[0] as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
  } as UserPrediction;
}

/** Sauvegarde la prédiction du groupe (winner, podium ou top10) pour une étape. */
export async function saveTeamPrediction(
  teamId: string,
  raceId: string,
  stage: RaceStage,
  type: "winner" | "podium" | "top10",
  selections: string[]
): Promise<TeamPrediction> {
  const { data, error } = await db.query<TeamPrediction>("/api/team-predictions", {
    method: "POST",
    body: JSON.stringify({
      team_id: teamId,
      race_id: raceId,
      stage,
      type,
      selections,
    }),
  });
  if (error) throw new Error(error);
  const row = data as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
  } as TeamPrediction;
}

/** Récupère la prédiction du groupe pour une étape. */
export async function getTeamPrediction(
  teamId: string,
  raceId: string,
  stage: RaceStage
): Promise<TeamPrediction | null> {
  const { data, error } = await db.query<TeamPrediction[]>(
    `/data/team_predictions?team_id=eq.${teamId}&race_id=eq.${raceId}&stage=eq.${stage}&order=updated_at.desc&limit=1`
  );
  if (error && !error.includes("not found")) throw new Error(error);
  if (!data || data.length === 0) return null;
  const row = data[0] as any;
  return {
    ...row,
    selections: (row.selections || []) as string[],
  } as TeamPrediction;
}
