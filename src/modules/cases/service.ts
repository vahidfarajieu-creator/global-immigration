import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  caseAssignments, caseDeadlines, caseNotes, caseParticipants, caseStatusHistory, caseTasks, cases, clients, countries,
  documentRequests, documents, documentVersions, immigrationRoutes, profiles, roles, userRoles, users,
} from "@/db/schema";
import { can, ForbiddenError } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import { ensureClient } from "@/modules/clients/service";
import type { DbLike } from "@/modules/identity/types";

/**
 * Case management. Row-level security decides which cases a user can see at all; database triggers decide who may
 * write (platform staff, or staff assigned to the case). The checks here are the first line, with clearer errors.
 */
export class CaseError extends Error {
  constructor(public code: "not_found" | "client_not_found" | "country_not_found" | "route_mismatch" | "invalid_transition" | "reason_required" | "not_assignable" | "already_assigned" | "case_closed" | "not_verified_for_country") {
    super(code);
  }
}

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export const CASE_STATUSES = [
  "enquiry", "onboarding", "document_collection", "in_preparation", "under_professional_review", "ready_for_submission",
  "submitted", "awaiting_decision", "decided", "closed", "on_hold",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];
export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export const TASK_STATUSES = ["open", "in_progress", "blocked", "done", "cancelled"] as const;
/** Roles whose holders may be assigned to work on a case. */
export const ASSIGNABLE_ROLES = ["caseworker", "immigration_professional"] as const;

const ACTIVE: CaseStatus[] = ["enquiry", "onboarding", "document_collection", "in_preparation", "under_professional_review", "ready_for_submission", "submitted", "awaiting_decision", "decided"];

/** Allowed status moves. A case can be put on hold from most stages and resumed to any active stage. */
export const TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  enquiry: ["onboarding", "on_hold", "closed"],
  onboarding: ["document_collection", "on_hold", "closed"],
  document_collection: ["in_preparation", "on_hold", "closed"],
  in_preparation: ["under_professional_review", "document_collection", "on_hold", "closed"],
  under_professional_review: ["ready_for_submission", "in_preparation", "on_hold", "closed"],
  ready_for_submission: ["submitted", "in_preparation", "on_hold"],
  submitted: ["awaiting_decision", "on_hold"],
  awaiting_decision: ["decided", "on_hold"],
  decided: ["closed"],
  on_hold: [...ACTIVE, "closed"],
  closed: [],
};

const canManage = (a: Actor) => can(a.roles, "case:assign");
const canWork = (a: Actor) => canManage(a) || can(a.roles, "case:update:assigned");
function requireWork(a: Actor) {
  if (!canWork(a)) throw new ForbiddenError("case:update:assigned");
}
function requireManage(a: Actor) {
  if (!canManage(a)) throw new ForbiddenError("case:assign");
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newReference(now = new Date()): string {
  const b = randomBytes(6);
  let s = "";
  for (const x of b) s += REF_ALPHABET[x % REF_ALPHABET.length];
  return `GI-${now.getUTCFullYear()}-${s}`;
}

async function loadCase(db: DbLike, caseId: string) {
  // Row-level security returns nothing for a case the user may not see.
  const [c] = await db.select().from(cases).where(and(eq(cases.id, caseId), isNull(cases.deletedAt)));
  if (!c) throw new CaseError("not_found");
  return c;
}

// ---------- Opening and assigning ----------

export const openCaseInput = z.object({
  clientEmail: z.email().trim().toLowerCase(),
  countryIso: z.string().trim().toUpperCase().length(2),
  routeId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
  priority: z.enum(PRIORITIES).default("normal"),
});
export async function openCase(db: DbLike, actor: Actor, input: z.input<typeof openCaseInput>) {
  requireManage(actor);
  const d = openCaseInput.parse(input);
  const [u] = await db.select({ id: users.id }).from(users).where(and(sql`lower(${users.email}) = ${d.clientEmail}`, isNull(users.deletedAt)));
  if (!u) throw new CaseError("client_not_found");
  const [country] = await db.select({ id: countries.id }).from(countries).where(eq(countries.isoCode, d.countryIso));
  if (!country) throw new CaseError("country_not_found");
  let routeVersionId: string | null = null;
  if (d.routeId) {
    const [r] = await db.select({ countryId: immigrationRoutes.countryId, v: immigrationRoutes.currentVersionId }).from(immigrationRoutes).where(eq(immigrationRoutes.id, d.routeId));
    if (!r || r.countryId !== country.id) throw new CaseError("route_mismatch");
    routeVersionId = r.v;
  }
  const clientId = await ensureClient(db, u.id);
  // No RETURNING: the read policy checks the case through a function that cannot see the row until the statement ends.
  const c = { id: randomUUID(), reference: newReference() };
  await db.insert(cases).values({ ...c, clientId, destinationCountryId: country.id, routeId: d.routeId, routeVersionId, priority: d.priority });
  await db.insert(caseStatusHistory).values({ caseId: c.id, fromStatus: null, toStatus: "enquiry", changedBy: actor.userId, reason: "opened" });
  await db.insert(caseParticipants).values({ caseId: c.id, clientId, role: "primary_applicant" });
  await writeAudit(db, { actorId: actor.userId, action: "case.open", entityType: "case", entityId: c.id, after: { reference: c.reference, clientId, country: d.countryIso } });
  return c;
}

/** Users who hold a role that can be assigned to case work. */
export async function assignableStaff(db: DbLike) {
  return db
    .selectDistinct({ id: users.id, email: users.email, displayName: profiles.displayName })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(inArray(roles.key, [...ASSIGNABLE_ROLES]), eq(users.status, "active"), isNull(users.deletedAt)))
    .orderBy(asc(users.email));
}

export async function assignCase(db: DbLike, actor: Actor, caseId: string, userId: string) {
  requireManage(actor);
  const c = await loadCase(db, caseId);
  if (c.status === "closed") throw new CaseError("case_closed");
  const [r] = await db
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(eq(userRoles.userId, userId), inArray(roles.key, [...ASSIGNABLE_ROLES]), eq(users.status, "active")))
    .limit(1);
  if (!r) throw new CaseError("not_assignable");
  const [existing] = await db.select({ id: caseAssignments.id }).from(caseAssignments).where(and(eq(caseAssignments.caseId, caseId), eq(caseAssignments.userId, userId), isNull(caseAssignments.endedAt)));
  if (existing) throw new CaseError("already_assigned");
  try {
    await db.insert(caseAssignments).values({ caseId, userId, assignmentRole: r.key, assignedBy: actor.userId });
  } catch (e) {
    // Professionals must be verified for the case's destination country (database rule).
    if (/professional_not_verified_for_country/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) throw new CaseError("not_verified_for_country");
    throw e;
  }
  await writeAudit(db, { actorId: actor.userId, action: "case.assign", entityType: "case", entityId: caseId, after: { userId, role: r.key } });
}

export async function endAssignment(db: DbLike, actor: Actor, assignmentId: string) {
  requireManage(actor);
  const [a] = await db.update(caseAssignments).set({ endedAt: new Date() }).where(and(eq(caseAssignments.id, assignmentId), isNull(caseAssignments.endedAt))).returning({ caseId: caseAssignments.caseId, userId: caseAssignments.userId });
  if (!a) throw new CaseError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: "case.unassign", entityType: "case", entityId: a.caseId, after: { userId: a.userId } });
}

// ---------- Progressing a case ----------

export async function changeStatus(db: DbLike, actor: Actor, caseId: string, to: CaseStatus, reason?: string) {
  requireWork(actor);
  const c = await loadCase(db, caseId);
  if (!TRANSITIONS[c.status].includes(to)) throw new CaseError("invalid_transition");
  const why = reason?.trim().slice(0, 2000) || null;
  if ((to === "on_hold" || to === "closed") && !why) throw new CaseError("reason_required");
  await db.update(cases).set({ status: to, closedAt: to === "closed" ? new Date() : null }).where(eq(cases.id, caseId));
  await db.insert(caseStatusHistory).values({ caseId, fromStatus: c.status, toStatus: to, changedBy: actor.userId, reason: why });
  await writeAudit(db, { actorId: actor.userId, action: "case.status", entityType: "case", entityId: caseId, before: { status: c.status }, after: { status: to } });
}

export async function setPriority(db: DbLike, actor: Actor, caseId: string, priority: (typeof PRIORITIES)[number]) {
  requireWork(actor);
  await loadCase(db, caseId);
  await db.update(cases).set({ priority: z.enum(PRIORITIES).parse(priority) }).where(eq(cases.id, caseId));
  await writeAudit(db, { actorId: actor.userId, action: "case.priority", entityType: "case", entityId: caseId, after: { priority } });
}

const dateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).transform((v) => new Date(`${v}T12:00:00Z`));

export const taskInput = z.object({
  title: z.string().trim().min(2).max(300),
  description: z.string().trim().max(4000).optional().transform((v) => v || null),
  dueAt: dateTime.optional().or(z.literal("").transform(() => undefined)),
  priority: z.enum(PRIORITIES).default("normal"),
  visibleToClient: z.boolean().default(false),
  assigneeId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
});
export async function addTask(db: DbLike, actor: Actor, caseId: string, input: z.input<typeof taskInput>) {
  requireWork(actor);
  const d = taskInput.parse(input);
  const c = await loadCase(db, caseId);
  if (c.status === "closed") throw new CaseError("case_closed");
  const [t] = await db.insert(caseTasks).values({ caseId, title: d.title, description: d.description, dueAt: d.dueAt ?? null, priority: d.priority, visibleToClient: d.visibleToClient, assigneeId: d.assigneeId }).returning({ id: caseTasks.id });
  await writeAudit(db, { actorId: actor.userId, action: "case.task.add", entityType: "case", entityId: caseId, after: { taskId: t!.id } });
  return t!.id;
}

export async function setTaskStatus(db: DbLike, actor: Actor, taskId: string, status: (typeof TASK_STATUSES)[number]) {
  requireWork(actor);
  const s = z.enum(TASK_STATUSES).parse(status);
  const [t] = await db.update(caseTasks).set({ status: s, completedAt: s === "done" ? new Date() : null }).where(eq(caseTasks.id, taskId)).returning({ caseId: caseTasks.caseId });
  if (!t) throw new CaseError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: "case.task.status", entityType: "case", entityId: t.caseId, after: { taskId, status: s } });
}

export const deadlineInput = z.object({ label: z.string().trim().min(2).max(300), dueAt: dateTime, isStatutory: z.boolean().default(false) });
export async function addDeadline(db: DbLike, actor: Actor, caseId: string, input: z.input<typeof deadlineInput>) {
  requireWork(actor);
  const d = deadlineInput.parse(input);
  await loadCase(db, caseId);
  await db.insert(caseDeadlines).values({ caseId, label: d.label, dueAt: d.dueAt, isStatutory: d.isStatutory });
  await writeAudit(db, { actorId: actor.userId, action: "case.deadline.add", entityType: "case", entityId: caseId, after: { label: d.label } });
}

export async function markDeadlineMet(db: DbLike, actor: Actor, deadlineId: string) {
  requireWork(actor);
  const [d] = await db.update(caseDeadlines).set({ metAt: new Date() }).where(and(eq(caseDeadlines.id, deadlineId), isNull(caseDeadlines.metAt))).returning({ caseId: caseDeadlines.caseId });
  if (!d) throw new CaseError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: "case.deadline.met", entityType: "case", entityId: d.caseId, after: { deadlineId } });
}

export const noteInput = z.object({ body: z.string().trim().min(1).max(8000), isInternal: z.boolean().default(true) });
export async function addNote(db: DbLike, actor: Actor, caseId: string, input: z.input<typeof noteInput>) {
  requireWork(actor);
  const d = noteInput.parse(input);
  await loadCase(db, caseId);
  await db.insert(caseNotes).values({ caseId, authorId: actor.userId, body: d.body, isInternal: d.isInternal });
  await writeAudit(db, { actorId: actor.userId, action: "case.note.add", entityType: "case", entityId: caseId, after: { internal: d.isInternal } });
}

// ---------- Reading ----------

/** Cases the staff member can see (row-level security scopes caseworkers to their assigned cases). */
export async function listCases(db: DbLike, filter: { status?: CaseStatus | "open" | "all"; mine?: string } = {}) {
  const where = [isNull(cases.deletedAt)];
  if (filter.status === "open" || !filter.status) where.push(sql`${cases.status} <> 'closed'`);
  else if (filter.status !== "all") where.push(eq(cases.status, filter.status));
  if (filter.mine) where.push(sql`EXISTS (SELECT 1 FROM case_assignments a WHERE a.case_id = ${cases.id} AND a.user_id = ${filter.mine} AND a.ended_at IS NULL)`);
  return db
    .select({
      id: cases.id, reference: cases.reference, status: cases.status, priority: cases.priority, openedAt: cases.openedAt,
      countryIso: countries.isoCode, clientEmail: users.email, clientName: profiles.displayName,
      nextDeadline: sql<Date | null>`(SELECT min(d.due_at) FROM case_deadlines d WHERE d.case_id = ${cases.id} AND d.met_at IS NULL)`.mapWith((v) => (v ? new Date(v) : null)),
    })
    .from(cases)
    .innerJoin(countries, eq(countries.id, cases.destinationCountryId))
    .innerJoin(clients, eq(clients.id, cases.clientId))
    .innerJoin(users, eq(users.id, clients.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(...where))
    .orderBy(desc(cases.openedAt))
    .limit(200);
}

async function caseDocuments(db: DbLike, caseId: string) {
  return db
    .select({
      id: documents.id, title: documents.title, documentType: documents.documentType, status: documents.status, createdAt: documents.createdAt,
      versionId: documentVersions.id, versionNumber: documentVersions.versionNumber, filename: documentVersions.originalFilename,
      mimeType: documentVersions.mimeType, sizeBytes: documentVersions.sizeBytes, scanStatus: documentVersions.scanStatus,
    })
    .from(documents)
    .leftJoin(documentVersions, eq(documentVersions.id, documents.currentVersionId))
    .where(and(eq(documents.caseId, caseId), isNull(documents.deletedAt)))
    .orderBy(desc(documents.createdAt));
}

async function caseRequests(db: DbLike, caseId: string) {
  return db.select().from(documentRequests).where(eq(documentRequests.caseId, caseId)).orderBy(desc(documentRequests.createdAt));
}

async function caseHistory(db: DbLike, caseId: string) {
  return db.select().from(caseStatusHistory).where(eq(caseStatusHistory.caseId, caseId)).orderBy(desc(caseStatusHistory.changedAt));
}

/** Everything a staff member needs on the case page. Internal notes are included (row-level security allows staff only). */
export async function getCaseForStaff(db: DbLike, caseId: string) {
  const c = await loadCase(db, caseId);
  const [client] = await db.select({ email: users.email, name: profiles.displayName, userId: users.id }).from(clients).innerJoin(users, eq(users.id, clients.userId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(clients.id, c.clientId));
  const [country] = await db.select({ isoCode: countries.isoCode }).from(countries).where(eq(countries.id, c.destinationCountryId));
  const route = c.routeId ? (await db.select({ officialName: immigrationRoutes.officialName, slug: immigrationRoutes.slug }).from(immigrationRoutes).where(eq(immigrationRoutes.id, c.routeId)))[0] ?? null : null;
  const [assignments, history, tasks, deadlines, notes, docs, requests] = await Promise.all([
    db.select({ id: caseAssignments.id, userId: caseAssignments.userId, role: caseAssignments.assignmentRole, assignedAt: caseAssignments.assignedAt, email: users.email }).from(caseAssignments).innerJoin(users, eq(users.id, caseAssignments.userId)).where(and(eq(caseAssignments.caseId, caseId), isNull(caseAssignments.endedAt))),
    caseHistory(db, caseId),
    db.select().from(caseTasks).where(eq(caseTasks.caseId, caseId)).orderBy(asc(caseTasks.status), asc(caseTasks.dueAt)),
    db.select().from(caseDeadlines).where(eq(caseDeadlines.caseId, caseId)).orderBy(asc(caseDeadlines.dueAt)),
    db.select({ id: caseNotes.id, body: caseNotes.body, isInternal: caseNotes.isInternal, createdAt: caseNotes.createdAt, authorEmail: users.email }).from(caseNotes).innerJoin(users, eq(users.id, caseNotes.authorId)).where(eq(caseNotes.caseId, caseId)).orderBy(desc(caseNotes.createdAt)),
    caseDocuments(db, caseId),
    caseRequests(db, caseId),
  ]);
  return { case: c, client: client ?? null, countryIso: country?.isoCode ?? "", route, assignments, history, tasks, deadlines, notes, documents: docs, requests };
}

/** The signed-in client's own cases. */
export async function listMyCases(db: DbLike, userId: string) {
  return db
    .select({ id: cases.id, reference: cases.reference, status: cases.status, openedAt: cases.openedAt, countryIso: countries.isoCode,
      openRequests: sql<number>`(SELECT count(*) FROM document_requests r WHERE r.case_id = ${cases.id} AND r.status IN ('requested','overdue'))`.mapWith(Number) })
    .from(cases)
    .innerJoin(clients, eq(clients.id, cases.clientId))
    .innerJoin(countries, eq(countries.id, cases.destinationCountryId))
    .where(and(eq(clients.userId, userId), isNull(cases.deletedAt)))
    .orderBy(desc(cases.openedAt));
}

/**
 * One of the client's own cases by reference. Only tasks marked visible and non-internal notes come back:
 * row-level security filters the rest, and the queries filter them again.
 */
export async function getMyCase(db: DbLike, userId: string, reference: string) {
  const [c] = await db
    .select({ id: cases.id, reference: cases.reference, status: cases.status, openedAt: cases.openedAt, closedAt: cases.closedAt, countryIso: countries.isoCode, routeId: cases.routeId })
    .from(cases)
    .innerJoin(clients, eq(clients.id, cases.clientId))
    .innerJoin(countries, eq(countries.id, cases.destinationCountryId))
    .where(and(eq(cases.reference, reference), eq(clients.userId, userId), isNull(cases.deletedAt)));
  if (!c) throw new CaseError("not_found");
  const route = c.routeId ? (await db.select({ officialName: immigrationRoutes.officialName }).from(immigrationRoutes).where(eq(immigrationRoutes.id, c.routeId)))[0] ?? null : null;
  const [history, tasks, deadlines, notes, docs, requests] = await Promise.all([
    caseHistory(db, c.id),
    db.select({ id: caseTasks.id, title: caseTasks.title, description: caseTasks.description, status: caseTasks.status, dueAt: caseTasks.dueAt }).from(caseTasks).where(and(eq(caseTasks.caseId, c.id), eq(caseTasks.visibleToClient, true))).orderBy(asc(caseTasks.dueAt)),
    db.select({ id: caseDeadlines.id, label: caseDeadlines.label, dueAt: caseDeadlines.dueAt, metAt: caseDeadlines.metAt }).from(caseDeadlines).where(eq(caseDeadlines.caseId, c.id)).orderBy(asc(caseDeadlines.dueAt)),
    db.select({ id: caseNotes.id, body: caseNotes.body, createdAt: caseNotes.createdAt }).from(caseNotes).where(and(eq(caseNotes.caseId, c.id), eq(caseNotes.isInternal, false))).orderBy(desc(caseNotes.createdAt)),
    caseDocuments(db, c.id),
    caseRequests(db, c.id),
  ]);
  return { case: c, route, history: history.map((h) => ({ toStatus: h.toStatus, changedAt: h.changedAt })), tasks, deadlines, notes, documents: docs, requests };
}
