import type { PoolClient } from "pg";
import { pool } from "../models/db";

type BetlaneResultsParams = {
  team_id: string;
  race_id: string;
  stage?: string;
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

async function getTeamMeta(client: PoolClient, teamId: string) {
  const result = await client.query(
    `
      SELECT
        t.id,
        t.name,
        t.description,
        t.logo_id,
        t.is_open,
        t.owner_id,
        t.created_at,
        COALESCE(SUM(tm.points), 0)::int AS total_points_global,
        COUNT(tm.user_id)::int AS members_count
      FROM public.teams t
      LEFT JOIN public.team_members tm
        ON tm.team_id = t.id
      WHERE t.id = $1::uuid
      GROUP BY
        t.id,
        t.name,
        t.description,
        t.logo_id,
        t.is_open,
        t.owner_id,
        t.created_at
      LIMIT 1
    `,
    [teamId]
  );

  return result.rows[0] ?? null;
}

export async function getBetlaneResultsLeaderboard(
  userId: string,
  params: BetlaneResultsParams
) {
  return withUserContext(userId, async (client) => {
    const stage = params.stage ?? "race";

    await ensureTeamMembership(client, params.team_id, userId);

    const teamMeta = await getTeamMeta(client, params.team_id);

    const raceResultRes = await client.query(
      `
        SELECT
          race_id,
          stage,
          winner_id,
          top10_ids,
          extras,
          updated_at
        FROM public.race_results
        WHERE race_id = $1
          AND stage = $2
        LIMIT 1
      `,
      [params.race_id, stage]
    );

    const leaderboardRes = await client.query(
      `
        WITH agg AS (
          SELECT
            bb.user_id,
            COUNT(*)::int AS total_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.base_points_awarded, 0) > 0
            )::int AS correct_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.base_points_awarded, 0) = 0
                AND COALESCE(bb.final_points_awarded, 0) > 0
            )::int AS refunded_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.final_points_awarded, 0) = 0
            )::int AS zero_point_bets,
            COUNT(*) FILTER (WHERE bb.joker = true)::int AS joker_bets,
            COUNT(*) FILTER (WHERE bb.all_in = true)::int AS all_in_bets,
            COUNT(*) FILTER (WHERE bb.safe_bet = true)::int AS safe_bets,
            COALESCE(SUM(bb.base_points_awarded), 0)::int AS base_points_total,
            COALESCE(SUM(bb.final_points_awarded), 0)::int AS final_points_total,
            ROUND(AVG(bb.pick_rate_snapshot)::numeric, 4) AS avg_pick_rate
          FROM public.betlane_bets bb
          WHERE bb.team_id = $1::uuid
            AND bb.race_id = $2
            AND bb.stage = $3
            AND bb.status = 'settled'
          GROUP BY bb.user_id
        )
        SELECT
          agg.user_id,
          COALESCE(p.display_name, split_part(p.email, '@', 1), 'Unknown') AS display_name,
          p.email,
          p.avatar_url,
          p.favorite_team,
          agg.total_bets,
          agg.correct_bets,
          agg.refunded_bets,
          agg.zero_point_bets,
          agg.joker_bets,
          agg.all_in_bets,
          agg.safe_bets,
          agg.base_points_total,
          agg.final_points_total,
          agg.avg_pick_rate
        FROM agg
        LEFT JOIN public.profiles p
          ON p.id = agg.user_id
        ORDER BY
          agg.final_points_total DESC,
          agg.correct_bets DESC,
          agg.base_points_total DESC,
          display_name ASC
      `,
      [params.team_id, params.race_id, stage]
    );

    const ranking = leaderboardRes.rows.map((row: Record<string, any>, index: number) => ({
      rank: index + 1,
      user_id: row.user_id,
      display_name: row.display_name,
      email: row.email,
      avatar_url: row.avatar_url,
      favorite_team: row.favorite_team,
      total_bets: Number(row.total_bets ?? 0),
      correct_bets: Number(row.correct_bets ?? 0),
      refunded_bets: Number(row.refunded_bets ?? 0),
      zero_point_bets: Number(row.zero_point_bets ?? 0),
      joker_bets: Number(row.joker_bets ?? 0),
      all_in_bets: Number(row.all_in_bets ?? 0),
      safe_bets: Number(row.safe_bets ?? 0),
      base_points_total: Number(row.base_points_total ?? 0),
      final_points_total: Number(row.final_points_total ?? 0),
      avg_pick_rate: row.avg_pick_rate !== null ? Number(row.avg_pick_rate) : null,
      is_current_user: row.user_id === userId,
    }));

    const totalPointsOnRace = ranking.reduce(
      (sum, row) => sum + row.final_points_total,
      0
    );

    return {
      team_id: params.team_id,
      race_id: params.race_id,
      gp_id: params.race_id,
      stage,
      team: teamMeta
        ? {
            id: teamMeta.id,
            name: teamMeta.name,
            description: teamMeta.description,
            logo_id: teamMeta.logo_id,
            is_open: teamMeta.is_open,
            owner_id: teamMeta.owner_id,
            created_at: teamMeta.created_at,
            members_count: Number(teamMeta.members_count ?? 0),
            total_points_global: Number(teamMeta.total_points_global ?? 0),
            total_points_on_race: totalPointsOnRace,
          }
        : {
            id: params.team_id,
            name: null,
            description: null,
            logo_id: null,
            is_open: null,
            owner_id: null,
            created_at: null,
            members_count: 0,
            total_points_global: 0,
            total_points_on_race: totalPointsOnRace,
          },
      result_context: raceResultRes.rows[0] ?? null,
      ranking,
    };
  });
}

type SeasonLeaderboardParams = {
  team_id: string;
  season?: string;
};

export async function getSeasonLeaderboard(
  userId: string,
  params: SeasonLeaderboardParams
) {
  return withUserContext(userId, async (client) => {
    await ensureTeamMembership(client, params.team_id, userId);

    const teamMeta = await getTeamMeta(client, params.team_id);

    const seasonFilter = params.season
      ? `AND bb.race_id LIKE $2`
      : "";
    const queryParams: any[] = [params.team_id];
    if (params.season) queryParams.push(`%-${params.season}`);

    const leaderboardRes = await client.query(
      `
        WITH agg AS (
          SELECT
            bb.user_id,
            COUNT(*)::int AS total_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.base_points_awarded, 0) > 0
            )::int AS correct_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.base_points_awarded, 0) = 0
                AND COALESCE(bb.final_points_awarded, 0) > 0
            )::int AS refunded_bets,
            COUNT(*) FILTER (
              WHERE COALESCE(bb.final_points_awarded, 0) = 0
            )::int AS zero_point_bets,
            COUNT(*) FILTER (WHERE bb.joker = true)::int AS joker_bets,
            COUNT(*) FILTER (WHERE bb.all_in = true)::int AS all_in_bets,
            COUNT(*) FILTER (WHERE bb.safe_bet = true)::int AS safe_bets,
            COALESCE(SUM(bb.base_points_awarded), 0)::int AS base_points_total,
            COALESCE(SUM(bb.final_points_awarded), 0)::int AS final_points_total,
            COUNT(DISTINCT bb.race_id)::int AS races_played,
            ROUND(AVG(bb.pick_rate_snapshot)::numeric, 4) AS avg_pick_rate
          FROM public.betlane_bets bb
          WHERE bb.team_id = $1::uuid
            AND bb.status = 'settled'
            ${seasonFilter}
          GROUP BY bb.user_id
        )
        SELECT
          agg.user_id,
          COALESCE(p.display_name, split_part(p.email, '@', 1), 'Unknown') AS display_name,
          p.email,
          p.avatar_url,
          p.favorite_team,
          agg.total_bets,
          agg.correct_bets,
          agg.refunded_bets,
          agg.zero_point_bets,
          agg.joker_bets,
          agg.all_in_bets,
          agg.safe_bets,
          agg.base_points_total,
          agg.final_points_total,
          agg.races_played,
          agg.avg_pick_rate
        FROM agg
        LEFT JOIN public.profiles p
          ON p.id = agg.user_id
        ORDER BY
          agg.final_points_total DESC,
          agg.correct_bets DESC,
          agg.base_points_total DESC,
          display_name ASC
      `,
      queryParams
    );

    const breakdownParams: any[] = [params.team_id];
    if (params.season) breakdownParams.push(`%-${params.season}`);

    const breakdownRes = await client.query(
      `
        SELECT
          bb.user_id,
          bb.race_id,
          bb.stage,
          COALESCE(SUM(bb.final_points_awarded), 0)::int AS points,
          COUNT(*)::int AS bets_count,
          COUNT(*) FILTER (WHERE COALESCE(bb.base_points_awarded, 0) > 0)::int AS correct_bets
        FROM public.betlane_bets bb
        WHERE bb.team_id = $1::uuid
          AND bb.status = 'settled'
          ${seasonFilter}
        GROUP BY bb.user_id, bb.race_id, bb.stage
        ORDER BY bb.race_id, bb.stage
      `,
      breakdownParams
    );

    const breakdownByUser = new Map<string, any[]>();
    for (const row of breakdownRes.rows) {
      if (!breakdownByUser.has(row.user_id)) {
        breakdownByUser.set(row.user_id, []);
      }
      breakdownByUser.get(row.user_id)!.push({
        race_id: row.race_id,
        stage: row.stage,
        points: Number(row.points),
        bets_count: Number(row.bets_count),
        correct_bets: Number(row.correct_bets),
      });
    }

    const ranking = leaderboardRes.rows.map((row: Record<string, any>, index: number) => ({
      rank: index + 1,
      user_id: row.user_id,
      display_name: row.display_name,
      email: row.email,
      avatar_url: row.avatar_url,
      favorite_team: row.favorite_team,
      total_bets: Number(row.total_bets ?? 0),
      correct_bets: Number(row.correct_bets ?? 0),
      refunded_bets: Number(row.refunded_bets ?? 0),
      zero_point_bets: Number(row.zero_point_bets ?? 0),
      joker_bets: Number(row.joker_bets ?? 0),
      all_in_bets: Number(row.all_in_bets ?? 0),
      safe_bets: Number(row.safe_bets ?? 0),
      base_points_total: Number(row.base_points_total ?? 0),
      final_points_total: Number(row.final_points_total ?? 0),
      races_played: Number(row.races_played ?? 0),
      avg_pick_rate: row.avg_pick_rate !== null ? Number(row.avg_pick_rate) : null,
      is_current_user: row.user_id === userId,
      race_breakdown: breakdownByUser.get(row.user_id) ?? [],
    }));

    return {
      team_id: params.team_id,
      season: params.season ?? null,
      team: teamMeta
        ? {
            id: teamMeta.id,
            name: teamMeta.name,
            description: teamMeta.description,
            logo_id: teamMeta.logo_id,
            is_open: teamMeta.is_open,
            owner_id: teamMeta.owner_id,
            created_at: teamMeta.created_at,
            members_count: Number(teamMeta.members_count ?? 0),
            total_points_global: Number(teamMeta.total_points_global ?? 0),
          }
        : {
            id: params.team_id,
            name: null,
            description: null,
            logo_id: null,
            is_open: null,
            owner_id: null,
            created_at: null,
            members_count: 0,
            total_points_global: 0,
          },
      ranking,
    };
  });
}

export async function getBetlaneResultsDetails(
  userId: string,
  params: BetlaneResultsParams
) {
  return withUserContext(userId, async (client) => {
    const stage = params.stage ?? "race";

    await ensureTeamMembership(client, params.team_id, userId);

    const teamMeta = await getTeamMeta(client, params.team_id);

    const raceResultRes = await client.query(
      `
        SELECT
          race_id,
          stage,
          winner_id,
          top10_ids,
          extras,
          updated_at
        FROM public.race_results
        WHERE race_id = $1
          AND stage = $2
        LIMIT 1
      `,
      [params.race_id, stage]
    );

    const betsRes = await client.query(
      `
        SELECT
          bb.id,
          bb.user_id,
          bb.team_id,
          bb.race_id,
          bb.stage,
          bb.bet_type,
          bb.prediction,
          bb.joker,
          bb.all_in,
          bb.safe_bet,
          bb.status,
          bb.base_points_awarded,
          bb.final_points_awarded,
          bb.pick_rate_snapshot,
          bb.settled_at,
          bb.created_at,
          bb.updated_at,
          COALESCE(p.display_name, split_part(p.email, '@', 1), 'Unknown') AS display_name,
          p.email,
          p.avatar_url,
          p.favorite_team,
          CASE
            WHEN COALESCE(bb.base_points_awarded, 0) > 0 THEN true
            ELSE false
          END AS is_correct,
          CASE
            WHEN COALESCE(bb.base_points_awarded, 0) = 0
             AND COALESCE(bb.final_points_awarded, 0) > 0 THEN true
            ELSE false
          END AS is_refund_only
        FROM public.betlane_bets bb
        LEFT JOIN public.profiles p
          ON p.id = bb.user_id
        WHERE bb.team_id = $1::uuid
          AND bb.race_id = $2
          AND bb.stage = $3
          AND bb.status = 'settled'
        ORDER BY
          COALESCE(bb.final_points_awarded, 0) DESC,
          bb.created_at ASC,
          display_name ASC
      `,
      [params.team_id, params.race_id, stage]
    );

    const rankingAggRes = await client.query(
      `
        WITH agg AS (
          SELECT
            bb.user_id,
            COUNT(*)::int AS total_bets,
            COALESCE(SUM(bb.final_points_awarded), 0)::int AS final_points_total
          FROM public.betlane_bets bb
          WHERE bb.team_id = $1::uuid
            AND bb.race_id = $2
            AND bb.stage = $3
            AND bb.status = 'settled'
          GROUP BY bb.user_id
        )
        SELECT
          agg.user_id,
          COALESCE(p.display_name, split_part(p.email, '@', 1), 'Unknown') AS display_name,
          agg.total_bets,
          agg.final_points_total
        FROM agg
        LEFT JOIN public.profiles p
          ON p.id = agg.user_id
        ORDER BY
          agg.final_points_total DESC,
          agg.total_bets DESC,
          display_name ASC
      `,
      [params.team_id, params.race_id, stage]
    );

    const ranking = rankingAggRes.rows.map((row: Record<string, any>, index: number) => ({
      rank: index + 1,
      user_id: row.user_id,
      display_name: row.display_name,
      total_bets: Number(row.total_bets ?? 0),
      final_points_total: Number(row.final_points_total ?? 0),
    }));

    const totalPointsOnRace = ranking.reduce(
      (sum, row) => sum + row.final_points_total,
      0
    );

    const rows = betsRes.rows.map((row: Record<string, any>) => ({
      ...row,
      base_points_awarded: Number(row.base_points_awarded ?? 0),
      final_points_awarded: Number(row.final_points_awarded ?? 0),
      pick_rate_snapshot:
        row.pick_rate_snapshot !== null ? Number(row.pick_rate_snapshot) : null,
      is_correct: Boolean(row.is_correct),
      is_refund_only: Boolean(row.is_refund_only),
    }));

    return {
      team_id: params.team_id,
      race_id: params.race_id,
      gp_id: params.race_id,
      stage,
      team: teamMeta
        ? {
            id: teamMeta.id,
            name: teamMeta.name,
            description: teamMeta.description,
            logo_id: teamMeta.logo_id,
            is_open: teamMeta.is_open,
            owner_id: teamMeta.owner_id,
            created_at: teamMeta.created_at,
            members_count: Number(teamMeta.members_count ?? 0),
            total_points_global: Number(teamMeta.total_points_global ?? 0),
            total_points_on_race: totalPointsOnRace,
          }
        : {
            id: params.team_id,
            name: null,
            description: null,
            logo_id: null,
            is_open: null,
            owner_id: null,
            created_at: null,
            members_count: 0,
            total_points_global: 0,
            total_points_on_race: totalPointsOnRace,
          },
      result: raceResultRes.rows[0] ?? null,
      ranking,
      rows,
    };
  });
}
