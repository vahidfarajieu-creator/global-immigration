import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { clients, complianceReviews, incidentRecords, legalHolds, retentionPolicies, users } from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";
import type { Actor } from "@/modules/platform/settings";

/** Incidents, legal holds, retention rules and periodic reviews. */
export class ComplianceError extends Error {
  constructor(public code: "not_found" | "invalid_state" | "duplicate") {
    super(code);
  }
}

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export const INCIDENT_STATUSES = ["open", "contained", "resolved", "closed"] as const;
/** GDPR-style rule of thumb used for the on-screen clock when personal data is affected. */
export const NOTIFY_HOURS = 72;

const incidentInput = z.object({ title: z.string().trim().min(3).max(200), severity: z.enum(SEVERITIES), description: z.string().trim().min(5).max(8000), personalDataAffected: z.boolean(), detectedAt: z.coerce.date() });
export async function openIncident(db: DbLike, actor: Actor, input: z.input<typeof incidentInput>, now = new Date()) {
  assertCan(actor.roles, "compliance:manage");
  const d = incidentInput.parse(input);
  if (d.detectedAt > now) throw new z.ZodError([]);
  const id = randomUUID();
  await db.insert(incidentRecords).values({ id, ...d, ownerId: actor.userId, timeline: [{ at: now.toISOString(), by: actor.userId, status: "open" }] });
  await writeAudit(db, { actorId: actor.userId, action: "incident.open", entityType: "incident", entityId: id, after: { title: d.title, severity: d.severity, personalDataAffected: d.personalDataAffected } });
  return id;
}

export async function updateIncident(db: DbLike, actor: Actor, id: string, input: { status: string; note: string }, now = new Date()) {
  assertCan(actor.roles, "compliance:manage");
  const d = z.object({ status: z.enum(INCIDENT_STATUSES), note: z.string().trim().min(2).max(2000) }).parse(input);
  const [i] = await db.select().from(incidentRecords).where(eq(incidentRecords.id, id));
  if (!i) throw new ComplianceError("not_found");
  if (INCIDENT_STATUSES.indexOf(d.status) < INCIDENT_STATUSES.indexOf(i.status)) throw new ComplianceError("invalid_state");
  await db.update(incidentRecords).set({
    status: d.status,
    containedAt: i.containedAt ?? (d.status !== "open" ? now : null),
    resolvedAt: i.resolvedAt ?? (d.status === "resolved" || d.status === "closed" ? now : null),
    timeline: [...(i.timeline as unknown[]), { at: now.toISOString(), by: actor.userId, status: d.status, note: d.note }],
  }).where(eq(incidentRecords.id, id));
  await writeAudit(db, { actorId: actor.userId, action: "incident.update", entityType: "incident", entityId: id, before: { status: i.status }, after: d });
}
export async function listIncidents(db: DbLike) {
  return db.select().from(incidentRecords).orderBy(sql`${incidentRecords.status} = 'closed'`, desc(incidentRecords.detectedAt)).limit(200);
}

/** A hold stops erasure and retention for one person's records, found by their email. */
export async function placeHold(db: DbLike, actor: Actor, input: { email: string; reason: string }) {
  assertCan(actor.roles, "legal_hold:manage");
  const d = z.object({ email: z.email().trim().toLowerCase(), reason: z.string().trim().min(5).max(2000) }).parse(input);
  const [u] = await db.select({ id: users.id, clientId: clients.id }).from(users).leftJoin(clients, eq(clients.userId, users.id)).where(sql`lower(${users.email}) = ${d.email}`);
  if (!u) throw new ComplianceError("not_found");
  const [open] = await db.select({ id: legalHolds.id }).from(legalHolds).where(and(eq(legalHolds.entityId, u.id), isNull(legalHolds.releasedAt)));
  if (open) throw new ComplianceError("duplicate");
  const id = randomUUID();
  await db.insert(legalHolds).values({ id, entityType: "user", entityId: u.id, reason: d.reason, placedBy: actor.userId });
  await writeAudit(db, { actorId: actor.userId, action: "legal_hold.place", entityType: "user", entityId: u.id, after: { holdId: id, reason: d.reason } });
  return id;
}
export async function releaseHold(db: DbLike, actor: Actor, id: string, now = new Date()) {
  assertCan(actor.roles, "legal_hold:manage");
  const r = await db.update(legalHolds).set({ releasedAt: now, releasedBy: actor.userId }).where(and(eq(legalHolds.id, id), isNull(legalHolds.releasedAt))).returning({ entityId: legalHolds.entityId });
  if (!r.length) throw new ComplianceError("invalid_state");
  await writeAudit(db, { actorId: actor.userId, action: "legal_hold.release", entityType: "user", entityId: r[0]!.entityId, after: { holdId: id } });
}
export async function listHolds(db: DbLike) {
  return db.select({ id: legalHolds.id, reason: legalHolds.reason, createdAt: legalHolds.createdAt, releasedAt: legalHolds.releasedAt, subject: sql<string | null>`(select email from ${users} u where u.id = ${legalHolds.entityId})`, placedBy: sql<string | null>`(select email from ${users} u where u.id = ${legalHolds.placedBy})` })
    .from(legalHolds).orderBy(sql`${legalHolds.releasedAt} is not null`, desc(legalHolds.createdAt)).limit(200);
}

/** Record kinds the daily clean-up can delete (see app_apply_retention in drizzle/0015). Case files and invoices are never automatic. */
export const RETENTION_ENTITIES = ["contact_enquiry", "anonymous_assessment", "ai_conversation", "notification", "email_log", "access_log", "error_event"] as const;
export async function setRetention(db: DbLike, actor: Actor, input: { entityType: string; retentionDays: number; legalBasis: string }) {
  assertCan(actor.roles, "compliance:manage");
  const d = z.object({ entityType: z.enum(RETENTION_ENTITIES), retentionDays: z.coerce.number().int().min(30).max(3650), legalBasis: z.string().trim().min(3).max(1000) }).parse(input);
  await db.insert(retentionPolicies).values(d).onConflictDoUpdate({ target: retentionPolicies.entityType, set: { retentionDays: d.retentionDays, legalBasis: d.legalBasis } });
  await writeAudit(db, { actorId: actor.userId, action: "retention.set", entityType: "retention_policy", after: d });
}
export async function listRetention(db: DbLike) {
  return db.select().from(retentionPolicies).orderBy(retentionPolicies.entityType);
}
/** Daily job. Only kinds with a rule are touched; nothing is deleted until someone sets one. */
export async function applyRetention(db: DbLike, now = new Date()) {
  const out: Record<string, number> = {};
  for (const r of await listRetention(db)) {
    if (!(RETENTION_ENTITIES as readonly string[]).includes(r.entityType)) continue;
    const before = new Date(now.getTime() - r.retentionDays * 86_400_000).toISOString();
    const [x] = (await db.execute(sql`select app_apply_retention(${r.entityType}, ${before}::timestamptz) as n`)) as unknown as { n: string | number }[];
    out[r.entityType] = Number(x?.n ?? 0);
  }
  if (Object.values(out).some((n) => n > 0)) await writeAudit(db, { actorId: null, action: "retention.applied", entityType: "retention_policy", after: out });
  return out;
}

export const REVIEW_SUBJECTS = ["professional", "organisation", "route", "process"] as const;
export const REVIEW_OUTCOMES = ["passed", "action_needed", "failed"] as const;
export async function addReview(db: DbLike, actor: Actor, input: { subjectType: string; subjectId?: string; outcome: string; findings: string; nextReviewDue?: string }) {
  assertCan(actor.roles, "compliance:manage");
  const d = z.object({ subjectType: z.enum(REVIEW_SUBJECTS), subjectId: z.uuid().or(z.literal("")).optional(), outcome: z.enum(REVIEW_OUTCOMES), findings: z.string().trim().min(3).max(4000), nextReviewDue: z.coerce.date().optional() }).parse({ ...input, nextReviewDue: input.nextReviewDue || undefined });
  const id = randomUUID();
  await db.insert(complianceReviews).values({ id, subjectType: d.subjectType, subjectId: d.subjectId || id, reviewerId: actor.userId, outcome: d.outcome, findings: d.findings, nextReviewDue: d.nextReviewDue ?? null });
  await writeAudit(db, { actorId: actor.userId, action: "compliance.review", entityType: d.subjectType, entityId: d.subjectId || id, after: { outcome: d.outcome } });
  return id;
}
export async function listReviews(db: DbLike) {
  return db.select({ id: complianceReviews.id, subjectType: complianceReviews.subjectType, outcome: complianceReviews.outcome, findings: complianceReviews.findings, nextReviewDue: complianceReviews.nextReviewDue, createdAt: complianceReviews.createdAt, reviewer: sql<string | null>`(select email from ${users} u where u.id = ${complianceReviews.reviewerId})` })
    .from(complianceReviews).orderBy(desc(complianceReviews.createdAt)).limit(200);
}
