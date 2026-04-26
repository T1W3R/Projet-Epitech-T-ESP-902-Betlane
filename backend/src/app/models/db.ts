import { Pool } from "pg";

export const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5433", 10),
  user: process.env.DB_USER || "f1mates",
  password: process.env.DB_PASSWORD || "f1mates",
  database: process.env.DB_NAME || "f1mates",
});
