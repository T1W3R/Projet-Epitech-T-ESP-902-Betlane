import { pool } from "../models/db";

const RPC_PARAM_ORDER: Record<string, string[]> = {
  save_team_prediction: ["p_team_id", "p_race_id", "p_type", "p_selections"],
  save_prediction: ["p_team_id", "p_race_id", "p_type", "p_selections", "p_odds"],
  save_team_ranking: ["p_team_id", "p_bet_key", "p_items"],
};

export async function callRpcFunction(functionName: string, userId: string, params: Record<string, unknown>) {
  const client = await pool.connect();
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);

    const paramKeys = Object.keys(params);

    if (paramKeys.length === 0) {
      const result = await client.query(`SELECT * FROM public.${functionName}()`);
      return result.rows[0] || result.rows;
    }

    const order = RPC_PARAM_ORDER[functionName as keyof typeof RPC_PARAM_ORDER];
    const keys =
      order && order.every((k: string) => k in params) ? order : paramKeys;
    const values: unknown[] = keys.map((k) => (params[k] === null || params[k] === undefined ? null : params[k]));
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");

    const query = `SELECT * FROM public.${functionName}(${placeholders})`;
    console.log("RPC Query:", query, "Values:", values.length);

    const result = await client.query(query, values);
    return result.rows[0] || result.rows;
  } finally {
    client.release();
  }
}
