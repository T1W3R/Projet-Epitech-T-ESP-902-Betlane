import type { Pool, PoolClient } from "pg";
import type { BetType, RaceExtras, RaceResultContext } from "./types";
import { computePickRates, pickRateKey, scoreSingleBet } from "./scoring";
import { parseRaceExtras } from "./validateSlip";

type BetRow = {
  id: string;
  user_id: string;
  team_id: string;
  bet_type: BetType;
  prediction: unknown;
  joker: boolean;
  all_in: boolean;
  safe_bet: boolean;
};

function buildContext(row: {
  winner_id: string | null;
  top10_ids: unknown;
  extras: unknown;
}): RaceResultContext {
  const ex = parseRaceExtras(row.extras) as RaceExtras;
  return {
    winner_id: row.winner_id,
    top10_ids: row.top10_ids,
    extras: {
      fastest_lap_driver_id: ex.fastest_lap_driver_id ?? null,
      constructors_winner_id: ex.constructors_winner_id ?? null,
      safety_car: ex.safety_car ?? null,
      virtual_safety_car: ex.virtual_safety_car ?? null,
      dnf_count: ex.dnf_count ?? null,
      dnf_ordered_driver_ids: ex.dnf_ordered_driver_ids ?? null,
      first_crash_driver_id: ex.first_crash_driver_id ?? null,
      last_classified_driver_id: ex.last_classified_driver_id ?? null,
      penalty_driver_id: ex.penalty_driver_id ?? null,
      most_positions_gained_driver_id: ex.most_positions_gained_driver_id ?? null,
      full_classification: ex.full_classification ?? null,
    },
  };
}

export async function settleBetlaneBets(
  client: PoolClient,
  raceId: string,
  stage: string,
  opts: { dynamicScoring?: boolean } = {}
): Promise<{ settled: number; pointsByUser: Map<string, number>; pointsByTeam: Map<string, { userId: string, points: number }[]> }> {
  const rr = await client.query(
    `SELECT winner_id, top10_ids, extras FROM public.race_results WHERE race_id = $1 AND stage = $2`,
    [raceId, stage]
  );
  if (rr.rows.length === 0) {
    throw new Error(`no race results for race ${raceId} stage ${stage}`);
  }
  const ctx = buildContext(rr.rows[0]);

  const pending = await client.query<BetRow>(
    `SELECT id, user_id, team_id, bet_type, prediction, joker, all_in, safe_bet
     FROM public.betlane_bets
     WHERE race_id = $1 AND stage = $2 AND status = 'pending'
     FOR UPDATE`,
    [raceId, stage]
  );

  if (pending.rows.length === 0) {
    return { settled: 0, pointsByUser: new Map(), pointsByTeam: new Map() };
  }

  const pickRows = pending.rows.map((r: BetRow) => ({ bet_type: r.bet_type, prediction: r.prediction }));
  const pickRates = computePickRates(pickRows);

  const pointsByMember = new Map<string, number>();

  for (const bet of pending.rows) {
    const key = pickRateKey(bet.bet_type, bet.prediction);
    const pr = pickRates.get(key);
    const scored = scoreSingleBet(
      bet.bet_type,
      bet.prediction,
      ctx,
      { joker: bet.joker, all_in: bet.all_in, safe_bet: bet.safe_bet },
      { dynamicScoring: opts.dynamicScoring, pickRate: pr }
    );

    await client.query(
      `UPDATE public.betlane_bets SET
        status = 'settled',
        base_points_awarded = $2,
        final_points_awarded = $3,
        pick_rate_snapshot = $4,
        settled_at = now(),
        updated_at = now()
      WHERE id = $1`,
      [bet.id, scored.basePoints, scored.finalPoints, scored.pickRateSnapshot]
    );

    if (scored.finalPoints !== 0) {
      const mk = `${bet.team_id}\t${bet.user_id}`;
      pointsByMember.set(mk, (pointsByMember.get(mk) ?? 0) + scored.finalPoints);
    }
  }

  const pointsByUser = new Map<string, number>();
  const pointsByTeam = new Map<string, { userId: string, points: number }[]>();

  for (const [mk, pts] of pointsByMember) {
    const [teamId, userId] = mk.split("\t");
    await client.query(
      `UPDATE public.team_members SET points = points + $1 WHERE team_id = $2 AND user_id = $3`,
      [pts, teamId, userId]
    );
    pointsByUser.set(userId, (pointsByUser.get(userId) ?? 0) + pts);

    if (!pointsByTeam.has(teamId)) {
      pointsByTeam.set(teamId, []);
    }
    pointsByTeam.get(teamId)!.push({ userId, points: pts });
  }

  return { settled: pending.rows.length, pointsByUser, pointsByTeam };
}

export async function settleBetlaneWithPool(
  pool: Pool,
  raceId: string,
  stage: string,
  opts: { dynamicScoring?: boolean } = {}
): Promise<{ settled: number; pointsByUser: Map<string, number>; pointsByTeam: Map<string, { userId: string, points: number }[]> }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await settleBetlaneBets(client, raceId, stage, opts);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
