import { and, asc, desc, eq, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import {
  aiConversations, assessments, cases, clientAddresses, clientNationalities, clients, dataRequests, dependants, legalHolds, mfaRecoveryCodes,
  organisationMembers, organisations, profiles, sessions, userConsents, users,
} from "@/db/schema";
import { decryptField } from "@/lib/crypto";
import { assertCan } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

export const RESPONSE_DAYS = 30;
export const REQUEST_TYPES = ["erasure", "rectification", "restriction", "objection", "access"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export class DataRequestError extends Error {
  constructor(public code: "already_open" | "not_found" | "invalid_state" | "legal_hold" | "open_cases" | "self_handling" | "reason_required") {
    super(code);
  }
}

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

const OPEN = ["received", "identity_check", "in_progress"] as const;

// ---------- The person's side ----------

export const requestInput = z.object({ type: z.enum(REQUEST_TYPES), details: z.string().trim().max(2000).optional().transform((v) => v || null) });

/** Files a request. Only one open request of each type at a time. */
export async function fileRequest(db: DbLike, userId: string, input: z.input<typeof requestInput>, now = new Date()) {
  const d = requestInput.parse(input);
  if ((d.type === "rectification" || d.type === "objection" || d.type === "restriction") && !d.details) throw new DataRequestError("reason_required");
  const open = await db.select({ id: dataRequests.id }).from(dataRequests).where(and(eq(dataRequests.userId, userId), eq(dataRequests.type, d.type), inArray(dataRequests.status, [...OPEN])));
  if (open.length) throw new DataRequestError("already_open");
  const [row] = await db
    .insert(dataRequests)
    .values({ userId, type: d.type, details: d.details, dueAt: new Date(now.getTime() + RESPONSE_DAYS * 86_400_000) })
    .returning({ id: dataRequests.id });
  await writeAudit(db, { actorId: userId, action: `data_request.${d.type}.filed`, entityType: "data_request", entityId: row!.id });
  return row!.id;
}

export async function myRequests(db: DbLike, userId: string) {
  return db.select().from(dataRequests).where(eq(dataRequests.userId, userId)).orderBy(desc(dataRequests.createdAt));
}

/**
 * Builds a machine-readable copy of everything we hold about the person (portability). Security secrets
 * (password hash, two-step secret, token hashes) are never included. Recorded as a completed request.
 */
export async function exportMyData(db: DbLike, userId: string, now = new Date()) {
  const [u] = await db
    .select({ email: users.email, emailVerifiedAt: users.emailVerifiedAt, phone: users.phone, status: users.status, preferredLocale: users.preferredLocale, preferredCurrency: users.preferredCurrency, mfaEnabled: users.mfaEnabled, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
    .from(users)
    .where(eq(users.id, userId));
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  const [c] = await db.select().from(clients).where(eq(clients.userId, userId));
  const strip = <T extends Record<string, unknown>>(o: T | undefined, keys: string[]) => (o ? Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) : null);
  const clientId = c?.id;
  const [nat, addr, deps, caseRows, assess] = clientId
    ? await Promise.all([
        db.select().from(clientNationalities).where(eq(clientNationalities.clientId, clientId)),
        db.select().from(clientAddresses).where(eq(clientAddresses.clientId, clientId)),
        db.select().from(dependants).where(and(eq(dependants.clientId, clientId), isNull(dependants.deletedAt))),
        db.select({ reference: cases.reference, status: cases.status, openedAt: cases.openedAt, closedAt: cases.closedAt }).from(cases).where(eq(cases.clientId, clientId)),
        db.select({ id: assessments.id, status: assessments.status, createdAt: assessments.createdAt, completedAt: assessments.completedAt }).from(assessments).where(eq(assessments.clientId, clientId)),
      ])
    : [[], [], [], [], []];
  const [consents, orgs, requests] = await Promise.all([
    db.select({ type: userConsents.consentType, documentVersion: userConsents.documentVersion, grantedAt: userConsents.grantedAt, withdrawnAt: userConsents.withdrawnAt }).from(userConsents).where(eq(userConsents.userId, userId)),
    db.select({ legalName: organisations.legalName, type: organisations.type, status: organisations.status, role: organisationMembers.memberRole }).from(organisationMembers).innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId)).where(eq(organisationMembers.userId, userId)),
    db.select({ type: dataRequests.type, status: dataRequests.status, createdAt: dataRequests.createdAt, completedAt: dataRequests.completedAt }).from(dataRequests).where(eq(dataRequests.userId, userId)),
  ]);
  const data = {
    format: "global-immigration-export/1",
    exportedAt: now.toISOString(),
    account: u ?? null,
    profile: strip(p, ["id", "userId"]),
    client: strip(c, ["id", "userId", "notes", "sponsoringOrganisationId", "deletedAt"]),
    nationalities: nat.map(({ passportNumberEncrypted, id: _i, clientId: _c, ...n }) => ({ ...n, passportNumber: passportNumberEncrypted ? decryptField(passportNumberEncrypted) : null })),
    addresses: addr.map(({ id: _i, clientId: _c, ...a }) => a),
    dependants: deps.map(({ id: _i, clientId: _c, deletedAt: _d, ...x }) => x),
    cases: caseRows,
    assessments: assess,
    consents,
    organisations: orgs,
    dataRequests: requests,
  };
  const [row] = await db.insert(dataRequests).values({ userId, type: "portability", status: "completed", dueAt: now, completedAt: now }).returning({ id: dataRequests.id });
  await writeAudit(db, { actorId: userId, action: "data_request.portability.completed", entityType: "data_request", entityId: row!.id });
  return data;
}

// ---------- Staff side (compliance) ----------

export async function listRequests(db: DbLike, actor: Actor, filter: "open" | "all" = "open") {
  assertCan(actor.roles, "data_request:handle");
  return db
    .select({ id: dataRequests.id, type: dataRequests.type, status: dataRequests.status, details: dataRequests.details, dueAt: dataRequests.dueAt, createdAt: dataRequests.createdAt, completedAt: dataRequests.completedAt, email: users.email, userId: users.id, handledBy: dataRequests.handledBy })
    .from(dataRequests)
    .innerJoin(users, eq(users.id, dataRequests.userId))
    .where(filter === "open" ? inArray(dataRequests.status, [...OPEN]) : ne(dataRequests.type, "portability"))
    .orderBy(asc(dataRequests.dueAt))
    .limit(200);
}

async function loadRequest(db: DbLike, actor: Actor, id: string) {
  assertCan(actor.roles, "data_request:handle");
  const [r] = await db.select().from(dataRequests).where(eq(dataRequests.id, id));
  if (!r) throw new DataRequestError("not_found");
  if (r.userId === actor.userId) throw new DataRequestError("self_handling");
  return r;
}

export async function advanceRequest(db: DbLike, actor: Actor, id: string, status: "identity_check" | "in_progress") {
  const r = await loadRequest(db, actor, id);
  if (!OPEN.includes(r.status as (typeof OPEN)[number])) throw new DataRequestError("invalid_state");
  await db.update(dataRequests).set({ status, handledBy: actor.userId }).where(eq(dataRequests.id, id));
  await writeAudit(db, { actorId: actor.userId, action: `data_request.${status}`, entityType: "data_request", entityId: id });
}

/** Closes a request that staff handled by hand (rectification, restriction, objection, access) or refuses one, with a reason. */
export async function closeRequest(db: DbLike, actor: Actor, id: string, outcome: "completed" | "rejected", note: string, now = new Date()) {
  const r = await loadRequest(db, actor, id);
  if (!OPEN.includes(r.status as (typeof OPEN)[number])) throw new DataRequestError("invalid_state");
  if (!note.trim()) throw new DataRequestError("reason_required");
  if (r.type === "erasure" && outcome === "completed") throw new DataRequestError("invalid_state");
  await db.update(dataRequests).set({ status: outcome, handledBy: actor.userId, completedAt: now }).where(eq(dataRequests.id, id));
  await writeAudit(db, { actorId: actor.userId, action: `data_request.${outcome}`, entityType: "data_request", entityId: id, after: { note: note.trim().slice(0, 2000) } });
}

/**
 * Carries out an erasure request. Refused while a legal hold applies or a case is still open (those records
 * must be kept). Personal data is deleted or overwritten; the account can no longer sign in. Case records,
 * invoices and the audit log are kept as the law requires, now pointing to an anonymised account.
 */
export async function executeErasure(db: DbLike, actor: Actor, id: string, now = new Date()) {
  const r = await loadRequest(db, actor, id);
  if (r.type !== "erasure" || !OPEN.includes(r.status as (typeof OPEN)[number])) throw new DataRequestError("invalid_state");
  const userId = r.userId;
  const [c] = await db.select({ id: clients.id }).from(clients).where(eq(clients.userId, userId));
  const holdTargets = [eq(legalHolds.entityId, userId), ...(c ? [eq(legalHolds.entityId, c.id)] : [])];
  const holds = await db.select({ id: legalHolds.id }).from(legalHolds).where(and(isNull(legalHolds.releasedAt), or(...holdTargets)));
  if (holds.length) throw new DataRequestError("legal_hold");
  if (c) {
    const open = await db.select({ id: cases.id }).from(cases).where(and(eq(cases.clientId, c.id), notInArray(cases.status, ["closed"]), isNull(cases.deletedAt)));
    if (open.length) throw new DataRequestError("open_cases");
    await db.delete(clientNationalities).where(eq(clientNationalities.clientId, c.id));
    await db.delete(clientAddresses).where(eq(clientAddresses.clientId, c.id));
    await db.update(dependants).set({ givenName: "—", familyName: "—", dateOfBirth: null, nationalityCode: null, deletedAt: now }).where(eq(dependants.clientId, c.id));
    await db.update(clients).set({ countryOfResidence: null, maritalStatus: null, occupation: null, notes: null, deletedAt: now }).where(eq(clients.id, c.id));
  }
  await db.update(profiles).set({ givenName: null, familyName: null, displayName: null, dateOfBirth: null, avatarObjectKey: null }).where(eq(profiles.userId, userId));
  await db.update(users)
    .set({ email: sql`'erased-' || ${users.id} || '@invalid'`, phone: null, passwordHash: null, mfaEnabled: false, mfaSecretEncrypted: null, mfaLastStep: null, status: "deactivated", deletedAt: now })
    .where(eq(users.id, userId));
  await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
  await db.update(sessions).set({ revokedAt: now }).where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  await db.update(userConsents).set({ withdrawnAt: now }).where(and(eq(userConsents.userId, userId), isNull(userConsents.withdrawnAt)));
  await db.delete(organisationMembers).where(eq(organisationMembers.userId, userId));
  await db.delete(aiConversations).where(eq(aiConversations.userId, userId));
  await db.update(dataRequests).set({ status: "completed", handledBy: actor.userId, completedAt: now }).where(eq(dataRequests.id, id));
  await writeAudit(db, { actorId: actor.userId, action: "data_request.erasure.executed", entityType: "user", entityId: userId });
}
