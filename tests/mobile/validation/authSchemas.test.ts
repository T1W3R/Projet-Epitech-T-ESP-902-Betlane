import { loginSchema, signupSchema } from "../../../Mobile/src/validation/authSchemas";

// ─── loginSchema ──────────────────────────────────────────────────────────────

describe("loginSchema", () => {
  test("email invalide → erreur", () => {
    const result = loginSchema.safeParse({ email: "pas-un-email", password: "123" });
    expect(result.success).toBe(false);
  });

  test("email vide → erreur", () => {
    const result = loginSchema.safeParse({ email: "", password: "password" });
    expect(result.success).toBe(false);
  });

  test("mot de passe vide → erreur", () => {
    const result = loginSchema.safeParse({ email: "user@betlane.com", password: "" });
    expect(result.success).toBe(false);
  });

  test("données valides → parse réussi", () => {
    const result = loginSchema.safeParse({ email: "user@betlane.com", password: "Password123" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("user@betlane.com");
    }
  });

  test("email avec espaces autour → trimmé automatiquement", () => {
    const result = loginSchema.safeParse({ email: "  user@betlane.com  ", password: "Password123" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("user@betlane.com");
    }
  });
});

// ─── signupSchema ─────────────────────────────────────────────────────────────

describe("signupSchema", () => {
  const valid = {
    email: "user@betlane.com",
    password: "Password123",
    confirmPassword: "Password123",
    acceptedTerms: true,
  };

  test("données valides → parse réussi", () => {
    const result = signupSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  test("mot de passe trop court (< 6 caractères) → erreur", () => {
    const result = signupSchema.safeParse({ ...valid, password: "12345", confirmPassword: "12345" });
    expect(result.success).toBe(false);
    const msgs = JSON.stringify(result.error);
    expect(msgs).toContain("6 caracteres");
  });

  test("confirmPassword différent du mot de passe → erreur", () => {
    const result = signupSchema.safeParse({ ...valid, confirmPassword: "AutreMotDePasse" });
    expect(result.success).toBe(false);
    const msgs = JSON.stringify(result.error);
    expect(msgs).toContain("ne correspondent pas");
  });

  test("CGU non acceptées → erreur", () => {
    const result = signupSchema.safeParse({ ...valid, acceptedTerms: false });
    expect(result.success).toBe(false);
  });

  test("email invalide → erreur", () => {
    const result = signupSchema.safeParse({ ...valid, email: "invalide" });
    expect(result.success).toBe(false);
  });

  test("champ manquant → erreur", () => {
    const { confirmPassword: _, ...withoutConfirm } = valid;
    const result = signupSchema.safeParse(withoutConfirm);
    expect(result.success).toBe(false);
  });
});
