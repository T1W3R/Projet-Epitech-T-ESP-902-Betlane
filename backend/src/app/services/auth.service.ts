import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../models/db";
import { SignUpDto, SignInDto, AuthResponseDto } from "../dto/auth.dto";

const JWT_SECRET = process.env.JWT_SECRET || "f1mates-dev-secret-change-in-prod";

export async function signUp(dto: SignUpDto): Promise<AuthResponseDto> {
  const hash = await bcrypt.hash(dto.password, 10);

  const result = await pool.query(
    `INSERT INTO auth.users (email, encrypted_password) VALUES ($1, $2) RETURNING id, email`,
    [dto.email, hash]
  );

  const user = result.rows[0];
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  const profile = await pool.query(`SELECT * FROM public.profiles WHERE id = $1`, [user.id]);

  return {
    user: { id: user.id, email: user.email, ...profile.rows[0] },
    token,
  };
}

export async function signIn(dto: SignInDto): Promise<AuthResponseDto> {
  const result = await pool.query(
    `SELECT id, email, encrypted_password FROM auth.users WHERE email = $1`,
    [dto.email]
  );

  if (result.rows.length === 0) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(dto.password, user.encrypted_password);

  if (!valid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  const profile = await pool.query(`SELECT * FROM public.profiles WHERE id = $1`, [user.id]);

  return {
    user: { id: user.id, email: user.email, ...profile.rows[0] },
    token,
  };
}
