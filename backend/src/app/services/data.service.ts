import { PoolClient } from "pg";
import { pool } from "../models/db";
import { DataQueryDto, DataMutationDto, DataPatchDto, DataDeleteDto } from "../dto/data.dto";

async function withUserContext<T>(userId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query(`SET app.current_user_id = '${userId}'`);
    return await fn(client);
  } finally {
    client.release();
  }
}

export async function queryTable(table: string, userId: string, query: DataQueryDto) {
  return withUserContext(userId, async (client) => {
    const select = query.select || "*";
    const single = query.single === "true";

    const filters: string[] = [];
    const values: unknown[] = [];
    let valueIndex = 1;

    for (const [key, val] of Object.entries(query)) {
      if (["select", "single", "order", "limit"].includes(key)) continue;
      if (typeof val === "string" && val.includes(".")) {
        const [op, value] = val.split(".", 2);
        if (op === "eq") {
          filters.push(`${key} = $${valueIndex++}`);
          values.push(value);
        } else if (op === "in" && value.startsWith("(") && value.endsWith(")")) {
          const rawValues = value.slice(1, -1).split(",");
          const placeholders = rawValues.map(() => `$${valueIndex++}`).join(", ");
          filters.push(`${key} IN (${placeholders})`);
          values.push(...rawValues);
        }
      }
    }

    let sql = `SELECT ${select} FROM public.${table}`;
    if (filters.length) sql += ` WHERE ${filters.join(" AND ")}`;
    if (query.order) {
      const [col, dir] = query.order.split(".");
      sql += ` ORDER BY ${col} ${dir === "desc" ? "DESC" : "ASC"}`;
    }
    if (query.limit) sql += ` LIMIT ${query.limit}`;

    const result = await client.query(sql, values);
    return single ? result.rows[0] || null : result.rows;
  });
}

export async function insertRow(table: string, userId: string, dto: DataMutationDto) {
  return withUserContext(userId, async (client) => {
    const keys = Object.keys(dto.data);
    const values = Object.values(dto.data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");

    const result = await client.query(
      `INSERT INTO public.${table} (${keys.join(", ")}) VALUES (${placeholders}) RETURNING *`,
      values
    );
    return result.rows[0];
  });
}

export async function upsertRow(table: string, userId: string, dto: DataMutationDto) {
  return withUserContext(userId, async (client) => {
    const keys = Object.keys(dto.data);
    const values = Object.values(dto.data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
    const updates = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");

    const result = await client.query(
      `INSERT INTO public.${table} (${keys.join(", ")}) VALUES (${placeholders})
       ON CONFLICT (id) DO UPDATE SET ${updates} RETURNING *`,
      values
    );
    return result.rows[0];
  });
}

export async function patchRow(table: string, userId: string, dto: DataPatchDto) {
  return withUserContext(userId, async (client) => {
    const IMMUTABLE = ["id", "user_id", "team_id", "created_at"];
    const keys = Object.keys(dto.data).filter((k) => !IMMUTABLE.includes(k));

    if (keys.length === 0) throw new Error("NO_UPDATABLE_FIELDS");

    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
    const values: unknown[] = keys.map((k) => dto.data[k]);
    const whereParts: string[] = [];
    let idx = values.length + 1;

    for (const f of dto.filters) {
      if (f.operator === "eq") {
        whereParts.push(`${f.column} = $${idx++}`);
        values.push(f.value);
      }
    }

    if (whereParts.length === 0) throw new Error("INVALID_FILTERS");

    if (table === "team_messages") {
      whereParts.push(`user_id = $${idx++}`);
      values.push(userId);
    }

    const result = await client.query(
      `UPDATE public.${table} SET ${setClause} WHERE ${whereParts.join(" AND ")} RETURNING *`,
      values
    );

    if (result.rowCount === 0) throw new Error("NOT_FOUND");
    return result.rows[0];
  });
}

export async function deleteRow(table: string, userId: string, dto: DataDeleteDto) {
  return withUserContext(userId, async (client) => {
    const whereParts: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    for (const f of dto.filters) {
      if (f.operator === "eq") {
        whereParts.push(`${f.column} = $${idx++}`);
        values.push(f.value);
      }
    }

    if (whereParts.length === 0) throw new Error("INVALID_FILTERS");

    if (table === "team_messages") {
      whereParts.push(`user_id = $${idx++}`);
      values.push(userId);
    }

    const result = await client.query(
      `DELETE FROM public.${table} WHERE ${whereParts.join(" AND ")} RETURNING *`,
      values
    );
    return { deleted: result.rowCount || 0 };
  });
}
