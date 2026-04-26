import type { PoolClient } from "pg";
import { pool } from "../models/db";

type PlayerStatsParams = {
  team_id: string;
  season?: string;
};

async function withUserContext<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [userId]);
    return await fn(client);
  } finally {
    client.release();
  }
}

async function ensureTeamMembership(client: PoolClient, teamId: string, userId: string) {
  const member = await client.query(
    `
      SELECT 1
      FROM public.team_members
      WHERE team_id = $1::uuid
        AND user_id = $2::uuid
      LIMIT 1
    `,
    [teamId, userId]
  );

  if (member.rowCount === 0) {
    throw new Error("not a member of this team");
  }
}

export async function getPlayerStats(userId: string, params: PlayerStatsParams) {
  return withUserContext(userId, async (client) => {
    await ensureTeamMembership(client, params.team_id, userId);

    const season = params.season ?? new Date().getFullYear().toString();

    const statsRes = await client.query(
      `
        SELECT
          COUNT(*)::int AS total_bets,
          COUNT(*) FILTER (
            WHERE COALESCE(base_points_awarded, 0) > 0
          )::int AS won_bets,
          COALESCE(SUM(final_points_awarded), 0)::int AS season_total,
          COALESCE(SUM(final_points_awarded) FILTER (
            WHERE settled_at >= date_trunc('week', now())
          ), 0)::int AS this_week,
          COALESCE(SUM(final_points_awarded) FILTER (
            WHERE settled_at >= date_trunc('month', now())
          ), 0)::int AS this_month
        FROM public.betlane_bets
        WHERE user_id = $1::uuid
          AND team_id = $2::uuid
          AND status = 'settled'
          AND race_id ILIKE $3
      `,
      [userId, params.team_id, `%${season}%`]
    );

    const row = statsRes.rows[0];

    const totalBets = Number(row.total_bets ?? 0);
    const wonBets = Number(row.won_bets ?? 0);

    const successRate = totalBets > 0
      ? Math.round((wonBets / totalBets) * 100)
      : 0;

    const streakRes = await client.query(
      `
        SELECT
          race_id,
          bool_or(COALESCE(base_points_awarded, 0) > 0) AS has_win
        FROM public.betlane_bets
        WHERE user_id = $1::uuid
          AND team_id = $2::uuid
          AND status = 'settled'
          AND race_id ILIKE $3
        GROUP BY race_id
        ORDER BY MAX(settled_at) DESC
      `,
      [userId, params.team_id, `%${season}%`]
    );

    let currentStreak = 0;

    for (const race of streakRes.rows) {
      if (race.has_win) {
        currentStreak += 1;
      } else {
        break;
      }
    }

    return {
      user_id: userId,
      team_id: params.team_id,
      season,
      performances: {
        won_bets: wonBets,
        total_bets: totalBets,
        success_rate: successRate,
        current_streak: currentStreak,
      },
      points: {
        this_week: Number(row.this_week ?? 0),
        this_month: Number(row.this_month ?? 0),
        season_total: Number(row.season_total ?? 0),
      },
    };
  });
}
