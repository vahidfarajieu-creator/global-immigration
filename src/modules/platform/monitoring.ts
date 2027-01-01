import { and, desc, eq, gte, ilike, or, sql } from "drizzle-orm";
import { accessLogs, auditLogs, emailLogs, errorEvents, sessions, users } from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import type { DbLike } from "@/modules/identity/types";
import type { Actor } from "./settings";

export interface AuditFilter { q?: string; actor?: string; from?: string; to?: string; before?: number }
const day = /^\d{4}-\d{2}-\d{2}$/;

/** The audit log, newest first, 100 rows at a time. Reading it is limited to super and compliance admins by the database. */
export async function auditTrail(db: DbLike, actor: Actor, f: AuditFilter = {}) {
  assertCan(actor.roles, "audit:read");
  const like = f.q?.trim() ? `%${f.q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;
  const rows = await db.select({
    seq: auditLogs.seq, action: auditLogs.action, entityType: auditLogs.entityType, entityId: auditLogs.entityId, before: auditLogs.before, after: auditLogs.after, ip: auditLogs.ipAddress, createdAt: auditLogs.createdAt, email: users.email,
  }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId)).where(and(
    like ? or(ilike(auditLogs.action, like), ilike(auditLogs.entityType, like), sql`${auditLogs.entityId}::text = ${f.q!.trim()}`) : undefined,
    f.actor?.trim() ? ilike(users.email, `%${f.actor.trim().replace(/[\\%_]/g, "\\$&")}%`) : undefined,
    f.from && day.test(f.from) ? sql`${auditLogs.createdAt} >= ${f.from}::date` : undefined,
    f.to && day.test(f.to) ? sql`${auditLogs.createdAt} < ${f.to}::date + 1` : undefined,
    f.before ? sql`${auditLogs.seq} < ${f.before}` : undefined,
  )).orderBy(desc(auditLogs.seq)).limit(100);
  return rows;
}

export async function verifyAuditChain(db: DbLike, actor: Actor) {
  assertCan(actor.roles, "audit:read");
  const [r] = (await db.execute(sql`select checked, broken_seq from app_verify_audit_chain()`)) as unknown as { checked: string | number; broken_seq: string | number | null }[];
  return { checked: Number(r?.checked ?? 0), brokenSeq: r?.broken_seq == null ? null : Number(r.broken_seq) };
}

/** What the security page shows: recent refusals, unusual sign-in failures, staff without two-step sign-in, server errors. */
export async function securityOverview(db: DbLike, actor: Actor, now = new Date()) {
  assertCan(actor.roles, "security:monitor");
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const canAudit = actor.roles.includes("super_admin") || actor.roles.includes("compliance_admin");
  const failed = canAudit ? await db.select({ ip: auditLogs.ipAddress, n: sql<number>`count(*)::int`, last: sql<Date>`max(${auditLogs.createdAt})` }).from(auditLogs)
    .where(and(eq(auditLogs.action, "auth.login.failed"), gte(auditLogs.createdAt, since))).groupBy(auditLogs.ipAddress).orderBy(sql`count(*) desc`).limit(20) : null;
  const refused = await db.select({ id: accessLogs.id, resourceType: accessLogs.resourceType, reason: accessLogs.reason, ip: accessLogs.ipAddress, createdAt: accessLogs.createdAt, email: users.email }).from(accessLogs).leftJoin(users, eq(users.id, accessLogs.userId))
    .where(and(eq(accessLogs.granted, false), gte(accessLogs.createdAt, since))).orderBy(desc(accessLogs.createdAt)).limit(50);
  const noMfa = (await db.execute(sql`select distinct u.email from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id
    where r.key in ('super_admin','platform_admin','compliance_admin','content_editor','caseworker','finance_manager','immigration_professional') and not u.mfa_enabled and u.deleted_at is null and u.status = 'active' order by 1 limit 50`)) as unknown as { email: string }[];
  const [active] = await db.select({ n: sql<number>`count(*)::int` }).from(sessions).where(and(sql`${sessions.revokedAt} is null`, sql`${sessions.expiresAt} > ${now.toISOString()}::timestamptz`));
  const errors = await db.select({ message: errorEvents.message, path: errorEvents.path, n: sql<number>`count(*)::int`, last: sql<Date>`max(${errorEvents.createdAt})` }).from(errorEvents).where(gte(errorEvents.createdAt, since)).groupBy(errorEvents.message, errorEvents.path).orderBy(sql`max(${errorEvents.createdAt}) desc`).limit(30);
  return { failed: failed?.map((f) => ({ ...f, last: new Date(f.last) })) ?? null, refused, noMfa: noMfa.map((r) => r.email), activeSessions: active?.n ?? 0, errors: errors.map((e) => ({ ...e, last: new Date(e.last) })) };
}

export async function emailLog(db: DbLike, actor: Actor, status?: string) {
  assertCan(actor.roles, "notification:manage");
  return db.select({ id: emailLogs.id, to: emailLogs.toAddress, template: emailLogs.templateKey, status: emailLogs.status, error: emailLogs.error, createdAt: emailLogs.createdAt }).from(emailLogs)
    .where(status === "failed" ? eq(emailLogs.status, "failed") : undefined).orderBy(desc(emailLogs.createdAt)).limit(200);
}
