import { pool } from "../models/db";
import { UserPredictionDto, TeamPredictionDto, TeamRankingDto, RaceResultDto } from "../dto/data.dto";

async function withUserContext(userId: string, fn: (client: any) => Promise<any>) {
  const client = await pool.connect();
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    return await fn(client);
  } finally {
    client.release();
  }
}

export async function saveUserPrediction(userId: string, dto: UserPredictionDto) {
  return withUserContext(userId, async (client) => {
    const selectionsJson = JSON.stringify(dto.selections);
    const oddsJson = dto.odds != null ? JSON.stringify(dto.odds) : null;

    const result = await client.query(
      `SELECT * FROM public.save_prediction($1::uuid, $2::text, $3::text, $4::text, $5::jsonb, $6::jsonb)`,
      [dto.team_id, dto.race_id, dto.stage ?? "race", dto.type, selectionsJson, oddsJson]
    );
    return result.rows[0];
  });
}

export async function saveTeamPrediction(userId: string, dto: TeamPredictionDto) {
  return withUserContext(userId, async (client) => {
    const selectionsJson = Array.isArray(dto.selections)
      ? JSON.stringify(dto.selections)
      : typeof dto.selections === "string"
        ? dto.selections
        : JSON.stringify([]);

    const result = await client.query(
      `SELECT * FROM public.save_team_prediction($1::uuid, $2::text, $3::text, $4::text, $5::jsonb)`,
      [dto.team_id, dto.race_id, dto.stage ?? "race", dto.type, selectionsJson]
    );
    return result.rows[0];
  });
}

export async function saveTeamRanking(userId: string, dto: TeamRankingDto) {
  return withUserContext(userId, async (client) => {
    const itemsJson = JSON.stringify(dto.items);
    const result = await client.query(
      `SELECT * FROM public.save_team_ranking($1::uuid, $2::text, $3::jsonb)`,
      [dto.team_id, dto.bet_key, itemsJson]
    );
    return result.rows[0];
  });
}

export async function saveRaceResult(dto: RaceResultDto) {
  await pool.query(
    `INSERT INTO public.race_results (race_id, stage, winner_id, top10_ids, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (race_id, stage) DO UPDATE SET
       winner_id = EXCLUDED.winner_id,
       top10_ids = EXCLUDED.top10_ids,
       updated_at = now()`,
    [dto.race_id, dto.stage ?? "race", dto.winner_id || null, JSON.stringify(dto.top10_ids)]
  );
}

export async function settleRacePredictions(raceId: string, stage: string) {
  await pool.query(`SELECT public.settle_team_predictions($1, $2)`, [raceId, stage]);
}
