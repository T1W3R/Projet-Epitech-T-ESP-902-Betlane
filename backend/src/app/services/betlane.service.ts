import { pool } from "../models/db";
import { validateBetlaneItem, validateStage } from "../../betting/validateSlip";
import type { BetlaneBetInput } from "../../betting/types";

export async function replaceBetlaneSlip(
  userId: string,
  body: { team_id: string; race_id: string; stage?: string; bets: unknown[] }
) {
  const { team_id, race_id, stage = "race", bets } = body;
  if (!team_id || !race_id || !Array.isArray(bets)) {
    throw new Error("team_id, race_id, bets (array) required");
  }
  if (!validateStage(stage)) {
    throw new Error("invalid stage");
  }
  let jokerCount = 0;
  for (const raw of bets) {
    const r = raw as Record<string, unknown>;
    const b: BetlaneBetInput = {
      bet_type: r.bet_type as BetlaneBetInput["bet_type"],
      prediction: r.prediction,
      joker: !!r.joker,
      all_in: !!r.all_in,
      safe_bet: !!r.safe_bet,
    };
    const err = validateBetlaneItem(b);
    if (err) {
      throw new Error(err);
    }
    if (b.joker) jokerCount++;
  }
  if (jokerCount > 1) {
    throw new Error("at most one joker per slip");
  }

  const client = await pool.connect();
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    const mem = await client.query(
      `SELECT 1 FROM public.team_members WHERE team_id = $1::uuid AND user_id = $2::uuid`,
      [team_id, userId]
    );
    if (mem.rowCount === 0) {
      throw new Error("not a member of this team");
    }
    await client.query("BEGIN");
    await client.query(
      `DELETE FROM public.betlane_bets
       WHERE user_id = $1::uuid AND team_id = $2::uuid AND race_id = $3 AND stage = $4 AND status = 'pending'`,
      [userId, team_id, race_id, stage]
    );
    for (const raw of bets) {
      const r = raw as Record<string, unknown>;
      await client.query(
        `INSERT INTO public.betlane_bets (
          user_id, team_id, race_id, stage, bet_type, prediction, joker, all_in, safe_bet, status, updated_at
        ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, $7, $8, $9, 'pending', now())`,
        [
          userId,
          team_id,
          race_id,
          stage,
          r.bet_type,
          JSON.stringify(r.prediction),
          !!r.joker,
          !!r.all_in,
          !!r.safe_bet,
        ]
      );
    }
    await client.query("COMMIT");
    const list = await client.query(
      `SELECT * FROM public.betlane_bets
       WHERE user_id = $1::uuid AND team_id = $2::uuid AND race_id = $3 AND stage = $4 AND status = 'pending'
       ORDER BY created_at ASC`,
      [userId, team_id, race_id, stage]
    );
    return { ok: true as const, bets: list.rows };
  } catch (err: any) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23505") {
      throw new Error("only one joker allowed per race for this user");
    }
    throw err;
  } finally {
    client.release();
  }
}
