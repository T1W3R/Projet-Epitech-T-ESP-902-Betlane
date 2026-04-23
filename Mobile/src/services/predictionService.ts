import { db } from "./dbClient";
import type { RaceStage } from "../data/mockData";

/** Publie les résultats officiels d'une étape (P1..P10) côté backend. */
export async function postRaceResult(
  raceId: string,
  stage: RaceStage,
  top10Ids: string[],
  winnerId?: string | null,
  extras?: Record<string, unknown>,
): Promise<void> {
  const { error } = await db.query("/race-results", {
    method: "POST",
    body: JSON.stringify({
      race_id: raceId,
      stage,
      winner_id: winnerId ?? top10Ids[0] ?? null,
      top10_ids: top10Ids,
      extras: extras ?? {},
    }),
  });
  if (error) throw new Error(error);
}

/** Déclenche le règlement des paris pour une course et publie le podium
 *  des 3 meilleurs parieurs dans le chat de chaque groupe concerné. */
export async function settleRace(
  raceId: string,
  stage: RaceStage = "race",
): Promise<{ ok: boolean; betlane_settled?: number } | null> {
  const { data, error } = await db.query<{
    ok: boolean;
    betlane_settled?: number;
  }>(`/race-results/${encodeURIComponent(raceId)}/settle?stage=${stage}`, {
    method: "POST",
  });
  if (error) throw new Error(error);
  return data;
}

export type RaceBreakdownHit = {
  position: number;
  predicted: string;
  actual: string | null;
  correct: boolean;
  points: number;
};

export type RaceBreakdownBet = {
  kind: "legacy" | "betlane";
  type: string;
  selections: string[];
  hits: RaceBreakdownHit[];
  points: number;
  status?: string;
};

export type RaceBreakdownStanding = {
  userId: string;
  name: string;
  avatar_url: string | null;
  totalPoints: number;
  rank: number;
  bets: RaceBreakdownBet[];
};

export type RaceBreakdown = {
  ok: boolean;
  race_id: string;
  stage: string;
  team_id: string;
  result: { winner_id: string | null; top10_ids: string[] };
  standings: RaceBreakdownStanding[];
};

/** Récupère le classement détaillé + les paris de chaque membre d'une équipe
 *  pour une course/étape donnée (utilisé par le dialog du message podium). */
export async function fetchRaceBreakdown(
  raceId: string,
  teamId: string,
  stage: RaceStage = "race",
): Promise<RaceBreakdown> {
  const { data, error } = await db.query<RaceBreakdown>(
    `/race-results/${encodeURIComponent(raceId)}/breakdown?team_id=${encodeURIComponent(teamId)}&stage=${stage}`,
  );
  if (error) throw new Error(error);
  if (!data) throw new Error("empty response");
  return data;
}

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
  const userId = db.getUser()?.id;
  if (!userId) return null;
  const { data, error } = await db.query<UserPrediction[]>(
    `/data/user_predictions?user_id=eq.${userId}&team_id=eq.${teamId}&race_id=eq.${raceId}&stage=eq.${stage}&order=updated_at.desc&limit=1`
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
