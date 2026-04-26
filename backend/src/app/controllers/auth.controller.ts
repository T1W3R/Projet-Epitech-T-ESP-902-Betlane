import { Request, Response } from "express";
import * as authService from "../services/auth.service";

function respondPgRoleMissing(res: Response) {
  return res.status(503).json({
    error:
      "Base PostgreSQL inaccessible : le rôle indiqué par DB_USER n'existe pas sur cette instance.",
    hint: "Démarrez la base du projet : `docker compose up -d postgres` puis lancez le backend avec DB_PORT=5433 (port hôte du conteneur). Sinon créez le rôle sur votre Postgres local ou définissez DB_USER / DB_PASSWORD / DB_NAME pour correspondre à votre instance.",
  });
}

export async function signUp(req: Request, res: Response) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required" });
  }

  try {
    const result = await authService.signUp({ email, password });
    res.json(result);
  } catch (err: any) {
    if (err.code === "23505") {
      return res.status(400).json({ error: "Email already exists" });
    }
    if (
      err?.code === "28000" &&
      typeof err?.message === "string" &&
      err.message.includes("does not exist")
    ) {
      return respondPgRoleMissing(res);
    }
    res.status(500).json({ error: err.message });
  }
}

export async function signIn(req: Request, res: Response) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required" });
  }

  try {
    const result = await authService.signIn({ email, password });
    res.json(result);
  } catch (err: any) {
    if (err.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (
      err?.code === "28000" &&
      typeof err?.message === "string" &&
      err.message.includes("does not exist")
    ) {
      return respondPgRoleMissing(res);
    }
    res.status(500).json({ error: err.message });
  }
}

export async function changeEmail(req: Request, res: Response) {
  const userId = (req as any).userId as string | undefined;
  const { newEmail, password } = req.body;

  if (!userId) {
    return res.status(401).json({ error: "Missing token" });
  }
  if (!newEmail || !password) {
    return res
      .status(400)
      .json({ error: "newEmail and password are required" });
  }

  try {
    const result = await authService.changeEmail({ userId, newEmail, password });
    res.json(result);
  } catch (err: any) {
    if (err.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (err.message === "USER_NOT_FOUND") {
      return res.status(404).json({ error: "User not found" });
    }
    if (err.code === "23505") {
      return res.status(400).json({ error: "Email already exists" });
    }
    res.status(500).json({ error: err.message });
  }
}

export async function changePassword(req: Request, res: Response) {
  const userId = (req as any).userId as string | undefined;
  const { currentPassword, newPassword } = req.body;

  if (!userId) {
    return res.status(401).json({ error: "Missing token" });
  }
  if (!currentPassword || !newPassword) {
    return res
      .status(400)
      .json({ error: "currentPassword and newPassword are required" });
  }

  try {
    await authService.changePassword({ userId, currentPassword, newPassword });
    res.json({ ok: true });
  } catch (err: any) {
    if (err.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (err.message === "USER_NOT_FOUND") {
      return res.status(404).json({ error: "User not found" });
    }
    res.status(500).json({ error: err.message });
  }
}
