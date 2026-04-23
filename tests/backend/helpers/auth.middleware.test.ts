import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { authMiddleware } from "../../../backend/src/app/helpers/auth.middleware";
import type { Request, Response, NextFunction } from "express";

const JWT_SECRET = "f1mates-dev-secret-change-in-prod";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeReq(authorization?: string): Request {
  return { headers: { authorization } } as unknown as Request;
}

function makeRes() {
  const res: any = {};
  res.status = (code: number) => { res._status = code; return res; };
  res.json   = (body: unknown)  => { res._body   = body; return res; };
  return res;
}

function makeNext(): NextFunction & { called: boolean } {
  const fn: any = () => { fn.called = true; };
  fn.called = false;
  return fn;
}

function signToken(payload: object, expiresIn: string | number = "1h"): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

// ─── Header manquant / invalide ───────────────────────────────────────────────

test("authMiddleware : pas d'Authorization → 401 Missing token", () => {
  const res = makeRes();
  const next = makeNext();
  authMiddleware(makeReq(undefined), res, next);
  assert.equal(res._status, 401);
  assert.deepEqual(res._body, { error: "Missing token" });
  assert.equal(next.called, false);
});

test("authMiddleware : header sans 'Bearer ' → 401 Missing token", () => {
  const res = makeRes();
  const next = makeNext();
  authMiddleware(makeReq("Token abc123"), res, next);
  assert.equal(res._status, 401);
  assert.deepEqual(res._body, { error: "Missing token" });
  assert.equal(next.called, false);
});

test("authMiddleware : 'Bearer' seul sans espace → 401 Missing token", () => {
  const res = makeRes();
  authMiddleware(makeReq("Bearer"), res, makeNext());
  assert.equal(res._status, 401);
});

// ─── Token invalide / expiré ──────────────────────────────────────────────────

test("authMiddleware : token JWT malformé → 401 Invalid token", () => {
  const res = makeRes();
  const next = makeNext();
  authMiddleware(makeReq("Bearer ceci.n.est.pas.un.jwt"), res, next);
  assert.equal(res._status, 401);
  assert.deepEqual(res._body, { error: "Invalid token" });
  assert.equal(next.called, false);
});

test("authMiddleware : token signé avec un mauvais secret → 401 Invalid token", () => {
  const token = jwt.sign({ userId: "u1" }, "mauvais-secret", { expiresIn: "1h" });
  const res = makeRes();
  authMiddleware(makeReq(`Bearer ${token}`), res, makeNext());
  assert.equal(res._status, 401);
  assert.deepEqual(res._body, { error: "Invalid token" });
});

test("authMiddleware : token expiré → 401 Invalid token", () => {
  const token = signToken({ userId: "u1" }, -1); // expiration dans le passé
  const res = makeRes();
  authMiddleware(makeReq(`Bearer ${token}`), res, makeNext());
  assert.equal(res._status, 401);
  assert.deepEqual(res._body, { error: "Invalid token" });
});

// ─── Token valide ─────────────────────────────────────────────────────────────

test("authMiddleware : token valide → appelle next() et attache userId à req", () => {
  const token = signToken({ userId: "uuid-user-1" });
  const req = makeReq(`Bearer ${token}`);
  const res = makeRes();
  const next = makeNext();

  authMiddleware(req, res, next);

  assert.equal(next.called, true);
  assert.equal((req as any).userId, "uuid-user-1");
  assert.equal(res._status, undefined, "aucune réponse HTTP ne doit être envoyée");
});

test("authMiddleware : userId est bien extrait du payload JWT", () => {
  const token = signToken({ userId: "uuid-abc-456", role: "admin" });
  const req = makeReq(`Bearer ${token}`);
  authMiddleware(req, makeRes(), makeNext());
  assert.equal((req as any).userId, "uuid-abc-456");
});
