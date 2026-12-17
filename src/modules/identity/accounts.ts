import { and, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { authTokens, mfaRecoveryCodes, profiles, roles, sessions, userConsents, userRoles, users } from "@/db/schema";
import { base32Encode, decryptField, encryptField, randomToken, sha256Hex, verifyTotp } from "@/lib/crypto";
import { writeAudit } from "@/modules/compliance/audit";
import { hashPassword, validatePasswordStrength, verifyPassword } from "./password";
import type { DbLike } from "./types";

export class AccountError extends Error {
  constructor(public code: "weak_password" | "invalid_token" | "wrong_password" | "invalid_code" | "mfa_not_started" | "mfa_already_enabled" | "not_found") {
    super(code);
  }
}

export const TOKEN_TTL_MINUTES = { email_verify: 24 * 60, password_reset: 60 } as const;
export type TokenPurpose = keyof typeof TOKEN_TTL_MINUTES;
export const PRIVACY_DOCUMENT_VERSION = "2026-12";
const RECOVERY_CODE_COUNT = 10;

const normEmail = (e: string) => e.trim().toLowerCase();

export function checkPassword(pw: string, email: string): void {
  const weak = validatePasswordStrength(pw);
  const local = normEmail(email).split("@")[0] ?? "";
  if (weak || (local.length >= 4 && pw.toLowerCase().includes(local))) throw new AccountError("weak_password");
}

async function setUserContext(db: DbLike, userId: string) {
  await db.execute(sql`select set_config('app.user_id', ${userId}, true)`);
}

export const registrationInput = z.object({
  email: z.email().max(320),
  password: z.string().max(256),
  givenName: z.string().trim().min(1).max(120),
  familyName: z.string().trim().min(1).max(120),
  locale: z.string().regex(/^[a-z]{2}$/),
  privacyConsent: z.literal(true),
});

/**
 * Creates a client account in "pending_verification". If the email already exists nothing is changed and
 * `created` is false; the caller must respond identically in both cases (no account enumeration).
 * Must run inside a transaction (the consent insert relies on a transaction-local RLS setting).
 */
export async function registerUser(db: DbLike, input: z.input<typeof registrationInput>, meta: { ip?: string | null } = {}) {
  const d = registrationInput.parse(input);
  const email = normEmail(d.email);
  const [existing] = await db.select({ id: users.id, status: users.status }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  if (existing) return { created: false as const, userId: existing.id, status: existing.status };
  checkPassword(d.password, email);
  const [u] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword(d.password), status: "pending_verification", preferredLocale: d.locale })
    .returning({ id: users.id });
  const userId = u!.id;
  await db.insert(profiles).values({ userId, givenName: d.givenName, familyName: d.familyName, displayName: `${d.givenName} ${d.familyName}` });
  await setUserContext(db, userId);
  const [clientRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "client"));
  if (clientRole) await db.insert(userRoles).values({ userId, roleId: clientRole.id });
  await db.insert(userConsents).values({ userId, consentType: "privacy", documentVersion: PRIVACY_DOCUMENT_VERSION, locale: d.locale, ipAddress: meta.ip ?? null });
  await writeAudit(db, { actorId: userId, action: "auth.register", entityType: "user", entityId: userId, ipAddress: meta.ip ?? null });
  return { created: true as const, userId, status: "pending_verification" as const };
}

/** Issues a single-use token and invalidates earlier unused tokens of the same purpose. Returns the raw token. */
export async function issueToken(db: DbLike, userId: string, purpose: TokenPurpose, now = new Date()) {
  await db.update(authTokens).set({ usedAt: now }).where(and(eq(authTokens.userId, userId), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt)));
  const token = randomToken();
  await db.insert(authTokens).values({ userId, purpose, tokenHash: sha256Hex(token), expiresAt: new Date(now.getTime() + TOKEN_TTL_MINUTES[purpose] * 60_000) });
  return token;
}

/** Atomically marks a token used. Returns its user id, or null when unknown, used or expired. */
export async function consumeToken(db: DbLike, raw: string, purpose: TokenPurpose, now = new Date()) {
  if (!raw || raw.length > 200) return null;
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: now })
    .where(and(eq(authTokens.tokenHash, sha256Hex(raw)), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt), gt(authTokens.expiresAt, now)))
    .returning({ userId: authTokens.userId });
  return row?.userId ?? null;
}

export async function verifyEmail(db: DbLike, raw: string, now = new Date()) {
  const userId = await consumeToken(db, raw, "email_verify", now);
  if (!userId) throw new AccountError("invalid_token");
  await db
    .update(users)
    .set({ emailVerifiedAt: now, status: sql`CASE WHEN ${users.status} = 'pending_verification' THEN 'active'::user_status ELSE ${users.status} END` })
    .where(eq(users.id, userId));
  await writeAudit(db, { actorId: userId, action: "auth.email.verified", entityType: "user", entityId: userId });
  return userId;
}

/** Returns the account to email, or null. Callers must respond identically either way. */
export async function findAccountForEmail(db: DbLike, email: string) {
  const [u] = await db
    .select({ id: users.id, email: users.email, status: users.status, locale: users.preferredLocale })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${normEmail(email)}`, isNull(users.deletedAt)))
    .limit(1);
  return u ?? null;
}

/** Sets a new password from a reset link, clears lockout and signs out every session. */
export async function resetPassword(db: DbLike, raw: string, newPassword: string, now = new Date()) {
  const [tok] = await db
    .select({ userId: authTokens.userId, email: users.email })
    .from(authTokens)
    .innerJoin(users, eq(users.id, authTokens.userId))
    .where(and(eq(authTokens.tokenHash, sha256Hex(raw)), eq(authTokens.purpose, "password_reset"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, now)))
    .limit(1);
  if (!tok) throw new AccountError("invalid_token");
  checkPassword(newPassword, tok.email);
  const userId = await consumeToken(db, raw, "password_reset", now);
  if (!userId) throw new AccountError("invalid_token");
  await db.update(users).set({ passwordHash: await hashPassword(newPassword), failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, userId));
  await db.update(sessions).set({ revokedAt: now }).where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  await writeAudit(db, { actorId: userId, action: "auth.password.reset", entityType: "user", entityId: userId });
  return userId;
}

/** Changes the password after checking the current one; signs out every other session. */
export async function changePassword(db: DbLike, userId: string, currentSessionId: string, current: string, next: string, now = new Date()) {
  const [u] = await db.select({ hash: users.passwordHash, email: users.email }).from(users).where(eq(users.id, userId));
  if (!u?.hash || !(await verifyPassword(u.hash, current))) throw new AccountError("wrong_password");
  checkPassword(next, u.email);
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, userId));
  await db.update(sessions).set({ revokedAt: now }).where(and(eq(sessions.userId, userId), ne(sessions.id, currentSessionId), isNull(sessions.revokedAt)));
  await writeAudit(db, { actorId: userId, action: "auth.password.changed", entityType: "user", entityId: userId });
}

export const profileInput = z.object({
  givenName: z.string().trim().min(1).max(120),
  familyName: z.string().trim().min(1).max(120),
  preferredLocale: z.enum(["fa", "en", "ar", "fr", "es", "de", "pt"]),
});
export async function updateProfile(db: DbLike, userId: string, input: z.input<typeof profileInput>) {
  const d = profileInput.parse(input);
  await db
    .insert(profiles)
    .values({ userId, givenName: d.givenName, familyName: d.familyName, displayName: `${d.givenName} ${d.familyName}` })
    .onConflictDoUpdate({ target: profiles.userId, set: { givenName: d.givenName, familyName: d.familyName, displayName: `${d.givenName} ${d.familyName}` } });
  await db.update(users).set({ preferredLocale: d.preferredLocale }).where(eq(users.id, userId));
}

export async function getAccount(db: DbLike, userId: string) {
  const [row] = await db
    .select({ id: users.id, email: users.email, emailVerifiedAt: users.emailVerifiedAt, mfaEnabled: users.mfaEnabled, preferredLocale: users.preferredLocale, givenName: profiles.givenName, familyName: profiles.familyName, createdAt: users.createdAt })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, userId));
  if (!row) throw new AccountError("not_found");
  const [{ remaining }] = (await db.select({ remaining: sql<number>`count(*)::int` }).from(mfaRecoveryCodes).where(and(eq(mfaRecoveryCodes.userId, userId), isNull(mfaRecoveryCodes.usedAt)))) as [{ remaining: number }];
  return { ...row, recoveryCodesLeft: remaining };
}

export async function listSessions(db: DbLike, userId: string, now = new Date()) {
  return db
    .select({ id: sessions.id, createdAt: sessions.createdAt, ipAddress: sessions.ipAddress, userAgent: sessions.userAgent, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
    .orderBy(desc(sessions.createdAt));
}

/** Revokes one of the user's own sessions (scoped by user id, so nobody can revoke another person's session). */
export async function revokeOwnSession(db: DbLike, userId: string, sessionId: string) {
  await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  await writeAudit(db, { actorId: userId, action: "auth.session.revoked", entityType: "session", entityId: sessionId });
}

// ---------- Two-step sign-in (TOTP) ----------

/** Starts setup: stores a new encrypted secret (not yet active) and returns it for the QR code. */
export async function beginMfaSetup(db: DbLike, userId: string) {
  const [u] = await db.select({ enabled: users.mfaEnabled, email: users.email }).from(users).where(eq(users.id, userId));
  if (!u) throw new AccountError("not_found");
  if (u.enabled) throw new AccountError("mfa_already_enabled");
  const secret = base32Encode(Buffer.from(randomToken(20), "base64url").subarray(0, 20));
  await db.update(users).set({ mfaSecretEncrypted: encryptField(secret), mfaLastStep: null }).where(eq(users.id, userId));
  return { secret, email: u.email };
}

export async function pendingMfaSecret(db: DbLike, userId: string) {
  const [u] = await db.select({ enc: users.mfaSecretEncrypted, enabled: users.mfaEnabled, email: users.email }).from(users).where(eq(users.id, userId));
  return u?.enc && !u.enabled ? { secret: decryptField(u.enc), email: u.email } : null;
}

async function newRecoveryCodes(db: DbLike, userId: string) {
  await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const raw = randomToken(8).replace(/[^A-Za-z0-9]/g, "").slice(0, 10).toUpperCase().padEnd(10, "X");
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  await db.insert(mfaRecoveryCodes).values(codes.map((c) => ({ userId, codeHash: sha256Hex(c) })));
  return codes;
}

/** Confirms setup with a code from the app, turns MFA on, marks this session as passed and returns recovery codes (shown once). */
export async function confirmMfaSetup(db: DbLike, userId: string, sessionId: string, code: string, now = Date.now()) {
  const [u] = await db.select({ enc: users.mfaSecretEncrypted, enabled: users.mfaEnabled }).from(users).where(eq(users.id, userId));
  if (!u?.enc) throw new AccountError("mfa_not_started");
  if (u.enabled) throw new AccountError("mfa_already_enabled");
  const step = verifyTotp(decryptField(u.enc), code.trim(), now);
  if (step === null) throw new AccountError("invalid_code");
  await db.update(users).set({ mfaEnabled: true, mfaLastStep: step }).where(eq(users.id, userId));
  await db.update(sessions).set({ mfaPassed: true }).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  const codes = await newRecoveryCodes(db, userId);
  await writeAudit(db, { actorId: userId, action: "auth.mfa.enabled", entityType: "user", entityId: userId });
  return codes;
}

/**
 * Checks a 6-digit code (each time step usable once) or a recovery code (single use), then marks the
 * session as having passed two-step sign-in.
 */
export async function passMfa(db: DbLike, userId: string, sessionId: string, input: string, now = Date.now()) {
  const code = input.trim().toUpperCase();
  const [u] = await db.select({ enc: users.mfaSecretEncrypted, enabled: users.mfaEnabled, last: users.mfaLastStep }).from(users).where(eq(users.id, userId));
  if (!u?.enabled || !u.enc) throw new AccountError("mfa_not_started");
  let ok = false;
  let method = "totp";
  if (/^\d{6}$/.test(code)) {
    const step = verifyTotp(decryptField(u.enc), code, now);
    if (step !== null && (u.last === null || step > u.last)) {
      const updated = await db.update(users).set({ mfaLastStep: step }).where(and(eq(users.id, userId), sql`coalesce(${users.mfaLastStep}, -1) < ${step}`)).returning({ id: users.id });
      ok = updated.length === 1;
    }
  } else if (/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code)) {
    method = "recovery_code";
    const used = await db
      .update(mfaRecoveryCodes)
      .set({ usedAt: new Date(now) })
      .where(and(eq(mfaRecoveryCodes.userId, userId), eq(mfaRecoveryCodes.codeHash, sha256Hex(code)), isNull(mfaRecoveryCodes.usedAt)))
      .returning({ id: mfaRecoveryCodes.id });
    ok = used.length === 1;
  }
  if (!ok) {
    await writeAudit(db, { actorId: userId, action: "auth.mfa.failed", entityType: "user", entityId: userId });
    throw new AccountError("invalid_code");
  }
  await db.update(sessions).set({ mfaPassed: true }).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  await writeAudit(db, { actorId: userId, action: "auth.mfa.passed", entityType: "user", entityId: userId, after: { method } });
}

/** Turns MFA off after re-checking the password. */
export async function disableMfa(db: DbLike, userId: string, password: string) {
  const [u] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!u?.hash || !(await verifyPassword(u.hash, password))) throw new AccountError("wrong_password");
  await db.update(users).set({ mfaEnabled: false, mfaSecretEncrypted: null, mfaLastStep: null }).where(eq(users.id, userId));
  await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
  await writeAudit(db, { actorId: userId, action: "auth.mfa.disabled", entityType: "user", entityId: userId });
}

export async function regenerateRecoveryCodes(db: DbLike, userId: string, password: string) {
  const [u] = await db.select({ hash: users.passwordHash, enabled: users.mfaEnabled }).from(users).where(eq(users.id, userId));
  if (!u?.hash || !(await verifyPassword(u.hash, password))) throw new AccountError("wrong_password");
  if (!u.enabled) throw new AccountError("mfa_not_started");
  const codes = await newRecoveryCodes(db, userId);
  await writeAudit(db, { actorId: userId, action: "auth.mfa.recovery_regenerated", entityType: "user", entityId: userId });
  return codes;
}

