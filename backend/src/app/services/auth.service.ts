import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../models/db";
import {
  SignUpDto,
  SignInDto,
  AuthResponseDto,
  ChangeEmailDto,
  ChangePasswordDto,
} from "../dto/auth.dto";

const JWT_SECRET =
  process.env.JWT_SECRET || "f1mates-dev-secret-change-in-prod";

export async function signUp(dto: SignUpDto): Promise<AuthResponseDto> {
  const hash = await bcrypt.hash(dto.password, 10);

  const result = await pool.query(
    `INSERT INTO auth.users (email, encrypted_password) VALUES ($1, $2) RETURNING id, email`,
    [dto.email, hash],
  );

  const user = result.rows[0];
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  const profile = await pool.query(
    `SELECT * FROM public.profiles WHERE id = $1`,
    [user.id],
  );

  return {
    user: { ...profile.rows[0], id: user.id, email: user.email },
    token,
  };
}

export async function signIn(dto: SignInDto): Promise<AuthResponseDto> {
  const result = await pool.query(
    `SELECT id, email, encrypted_password FROM auth.users WHERE email = $1`,
    [dto.email],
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
  const profile = await pool.query(
    `SELECT * FROM public.profiles WHERE id = $1`,
    [user.id],
  );

  return {
    user: { ...profile.rows[0], id: user.id, email: user.email },
    token,
  };
}

export async function changeEmail(
  dto: ChangeEmailDto,
): Promise<AuthResponseDto> {
  const result = await pool.query(
    `SELECT id, email, encrypted_password FROM auth.users WHERE id = $1`,
    [dto.userId],
  );

  if (result.rows.length === 0) {
    throw new Error("USER_NOT_FOUND");
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(dto.password, user.encrypted_password);
  if (!valid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const updated = await pool.query(
    `UPDATE auth.users SET email = $1 WHERE id = $2 RETURNING id, email`,
    [dto.newEmail, dto.userId],
  );
  const updatedUser = updated.rows[0];

  await pool.query(`UPDATE public.profiles SET email = $1 WHERE id = $2`, [
    dto.newEmail,
    dto.userId,
  ]);

  const token = jwt.sign({ userId: updatedUser.id }, JWT_SECRET, {
    expiresIn: "7d",
  });
  const profile = await pool.query(
    `SELECT * FROM public.profiles WHERE id = $1`,
    [updatedUser.id],
  );

  // Same ordering as signIn: profile fields first, then id + canonical email from auth.users.
  return {
    user: { ...profile.rows[0], id: updatedUser.id, email: updatedUser.email },
    token,
  };
}

export async function changePassword(dto: ChangePasswordDto): Promise<void> {
  const result = await pool.query(
    `SELECT encrypted_password FROM auth.users WHERE id = $1`,
    [dto.userId],
  );

  if (result.rows.length === 0) {
    throw new Error("USER_NOT_FOUND");
  }

  const valid = await bcrypt.compare(
    dto.currentPassword,
    result.rows[0].encrypted_password,
  );
  if (!valid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const newHash = await bcrypt.hash(dto.newPassword, 10);
  await pool.query(
    `UPDATE auth.users SET encrypted_password = $1 WHERE id = $2`,
    [newHash, dto.userId],
  );
}
