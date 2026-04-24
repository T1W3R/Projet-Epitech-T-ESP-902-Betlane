import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import bcrypt from "bcrypt";

/**
 * Ce fichier utilise createRequire pour injecter un mock de pg (pool)
 * dans le cache de modules AVANT de charger auth.service.ts.
 * Cela permet de tester la logique métier sans connexion réelle à la base.
 *
 * Prérequis : NODE_PATH=backend/node_modules pour résoudre bcrypt et jsonwebtoken.
 */

const __filename = fileURLToPath(import.meta.url);
const _require = createRequire(__filename);
const ROOT = path.resolve(path.dirname(__filename), "../../..");

type AuthService = {
  signUp: (dto: { email: string; password: string }) => Promise<{ token: string; user: { email: string } }>;
  signIn: (dto: { email: string; password: string }) => Promise<{ token: string; user: { email: string } }>;
};

let svc: AuthService;

before(async () => {
  const storedHash = await bcrypt.hash("Password123", 10);

  const mockPool = {
    query: async (sql: string, params?: unknown[]) => {
      if (/INSERT INTO auth\.users/.test(sql))
        return { rows: [{ id: "uuid-1", email: params?.[0] ?? "test@betlane.com" }] };
      if (/SELECT \* FROM public\.profiles/.test(sql))
        return { rows: [{ display_name: "Tester", avatar_url: null, favorite_team: null }] };
      if (/SELECT id, email, encrypted_password/.test(sql)) {
        const email = params?.[0];
        if (email === "notfound@betlane.com") return { rows: [] };
        return { rows: [{ id: "uuid-1", email, encrypted_password: storedHash }] };
      }
      return { rows: [] };
    },
  };

  // Injection du mock dans le cache de modules (résolu avec extension .ts par tsx)
  const DB_PATH = path.resolve(ROOT, "backend/src/app/models/db.ts");
  (_require as any).cache[DB_PATH] = {
    id: DB_PATH,
    filename: DB_PATH,
    loaded: true,
    exports: { pool: mockPool },
    children: [],
    paths: [],
  };

  svc = _require(path.resolve(ROOT, "backend/src/app/services/auth.service.ts")) as AuthService;
});

test("signUp retourne un token JWT et les infos utilisateur", async () => {
  const result = await svc.signUp({ email: "new@betlane.com", password: "Password123" });
  assert.ok(typeof result.token === "string", "le token doit être une string");
  assert.ok(result.token.startsWith("ey"), "le token doit être un JWT (commence par 'ey')");
  assert.equal(result.user.email, "new@betlane.com");
});

test("signIn avec le bon mot de passe retourne un token JWT", async () => {
  const result = await svc.signIn({ email: "test@betlane.com", password: "Password123" });
  assert.ok(result.token.startsWith("ey"), "le token doit être un JWT valide");
  assert.equal(result.user.email, "test@betlane.com");
});

test("signIn avec mauvais mot de passe lance INVALID_CREDENTIALS", async () => {
  await assert.rejects(
    () => svc.signIn({ email: "test@betlane.com", password: "mauvais_mot_de_passe" }),
    { message: "INVALID_CREDENTIALS" }
  );
});

test("signIn avec email inconnu lance INVALID_CREDENTIALS", async () => {
  await assert.rejects(
    () => svc.signIn({ email: "notfound@betlane.com", password: "Password123" }),
    { message: "INVALID_CREDENTIALS" }
  );
});
