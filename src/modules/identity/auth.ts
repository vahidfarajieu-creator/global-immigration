import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { roles, sessions, userRoles, users } from "@/db/schema";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { isRoleKey, type RoleKey } from "@/lib/rbac/roles";
import { dummyVerify, verifyPassword } from "./password";
import type { DbLike } from "./types";

export const SESSION_TTL_HOURS = 12;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

export type AuthFailure = "invalid_credentials" | "locked" | "inactive" | "unverified";
export type AuthResult = { ok: true; userId: string } | { ok: false; reason: AuthFailure };

/**
 * Verifies email + password with lockout after repeated failures.
 * Always returns the same `invalid_credentials` for unknown email and wrong password.
 */
export async function authenticate(db: DbLike, email: string, password: string, now = new Date()): Promise<AuthResult> {
  const normalised = email.trim().toLowerCase();
  const [user] = await db.select().from(users).where(and(sql`lower(${users.email}) = ${normalised}`, isNull(users.deletedAt))).limit(1);
  if (!user || !user.passwordHash) {
    await dummyVerify(password);
    return { ok: false, reason: "invalid_credentials" };
  }
  if (user.lockedUntil && user.lockedUntil > now) return { ok: false, reason: "locked" };
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failures = user.failedLoginCount + 1;
    await db
      .update(users)
      .set({
        failedLoginCount: failures >= MAX_FAILED_LOGINS ? 0 : failures,
        lockedUntil: failures >= MAX_FAILED_LOGINS ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000) : user.lockedUntil,
      })
      .where(eq(users.id, user.id));
    return { ok: false, reason: failures >= MAX_FAILED_LOGINS ? "locked" : "invalid_credentials" };
  }
  if (user.status === "pending_verification") return { ok: false, reason: "unverified" };
  if (user.status !== "active") return { ok: false, reason: "inactive" };
  await db.update(users).set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: now }).where(eq(users.id, user.id));
  return { ok: true, userId: user.id };
}

/** Creates a session and returns the raw token (only ever sent to the browser in an HttpOnly cookie). */
export async function createSession(db: DbLike, userId: string, meta: { ip?: string | null; userAgent?: string | null } = {}, now = new Date()) {
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 3_600_000);
  await db.insert(sessions).values({
    userId,
    tokenHash: sha256Hex(token),
    ipAddress: meta.ip ?? null,
    userAgent: meta.userAgent?.slice(0, 500) ?? null,
    expiresAt,
  });
  return { token, expiresAt };
}

export interface SessionPrincipal {
  sessionId: string;
  userId: string;
  email: string;
  roles: RoleKey[];
  mfaPassed: boolean;
  mfaEnabled: boolean;
}

export async function resolveSession(db: DbLike, token: string | undefined | null, now = new Date()): Promise<SessionPrincipal | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db
    .select({ sessionId: sessions.id, userId: users.id, email: users.email, status: users.status, mfaPassed: sessions.mfaPassed, mfaEnabled: users.mfaEnabled })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256Hex(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, now), isNull(users.deletedAt)))
    .limit(1);
  if (!row || row.status !== "active") return null;
  const roleRows = await db.select({ key: roles.key }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(userRoles.userId, row.userId));
  return {
    sessionId: row.sessionId,
    userId: row.userId,
    email: row.email,
    roles: [...new Set(roleRows.map((r) => r.key).filter(isRoleKey))],
    mfaPassed: row.mfaPassed,
    mfaEnabled: row.mfaEnabled,
  };
}

export async function revokeSession(db: DbLike, token: string) {
  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.tokenHash, sha256Hex(token)));
}
