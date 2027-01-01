import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  caseDeadlines, cases, clients, countries, documentRequests, employeePermits, expiryReminders, invoiceItems, invoices, notifications,
  orgInvitations, organisationMembers, organisations, profiles, users,
} from "@/db/schema";
import { isIsoCountry } from "@/lib/geo/countries";
import { can, ForbiddenError } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

/**
 * Employer portal. HR staff of a verified employer invite people, track right-to-work expiry dates and see the
 * cases of employees who chose to share them. Row-level security and triggers in drizzle/0010 enforce the same rules.
 */
export class EmployerError extends Error {
  constructor(public code: "not_found" | "forbidden" | "duplicate" | "already_member" | "invitation_closed" | "not_verified" | "invalid_input" | "not_employee" | "invalid_state") {
    super(code);
  }
}
export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export const INVITE_ROLES = ["hr_admin", "hr_viewer", "employee"] as const;
export const PERMIT_TYPES = ["work_permit", "residence_permit", "visa", "passport", "other"] as const;
export const REMINDER_DAYS = [90, 60, 30, 7, 0] as const;
const INVITE_DAYS = 14;
const DAY = 86_400_000;

type OrgRole = "owner" | "hr_admin" | "hr_viewer" | "employee";

/** The caller's role in an organisation, or null. Reads through RLS, so non-members get nothing. */
export async function myRole(db: DbLike, userId: string, orgId: string): Promise<OrgRole | null> {
  const [m] = await db.select({ r: organisationMembers.memberRole }).from(organisationMembers)
    .where(and(eq(organisationMembers.organisationId, orgId), eq(organisationMembers.userId, userId)));
  return (m?.r as OrgRole) ?? null;
}
async function requireOrgRole(db: DbLike, userId: string, orgId: string, allowed: OrgRole[]) {
  const r = await myRole(db, userId, orgId);
  if (!r || !allowed.includes(r)) throw new EmployerError("forbidden");
  const [o] = await db.select({ status: organisations.status, type: organisations.type }).from(organisations).where(eq(organisations.id, orgId));
  if (!o) throw new EmployerError("not_found");
  if (o.status !== "verified") throw new EmployerError("not_verified");
  return r;
}
const HR: OrgRole[] = ["owner", "hr_admin", "hr_viewer"];
const MANAGERS: OrgRole[] = ["owner", "hr_admin"];

/** Organisations where the caller works in HR. */
export async function myEmployerOrgs(db: DbLike, userId: string) {
  return db
    .select({ id: organisations.id, legalName: organisations.legalName, status: organisations.status, role: organisationMembers.memberRole })
    .from(organisationMembers)
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(organisationMembers.userId, userId), inArray(organisationMembers.memberRole, HR), isNull(organisations.deletedAt)))
    .orderBy(asc(organisations.legalName));
}

export function daysUntil(expiresOn: string, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const [y, m, d] = expiresOn.split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - today) / DAY);
}
export type ExpiryState = "expired" | "within30" | "within90" | "ok";
export function expiryState(expiresOn: string, now = new Date()): ExpiryState {
  const n = daysUntil(expiresOn, now);
  return n < 0 ? "expired" : n <= 30 ? "within30" : n <= 90 ? "within90" : "ok";
}

export async function dashboard(db: DbLike, userId: string, orgId: string, now = new Date()) {
  const role = await requireOrgRole(db, userId, orgId, HR);
  const [org] = await db.select({ id: organisations.id, legalName: organisations.legalName, countryCode: organisations.countryCode }).from(organisations).where(eq(organisations.id, orgId));
  const members = await listMembers(db, userId, orgId);
  const permits = await listPermits(db, userId, orgId, now);
  const [inv] = await db.select({ n: sql<number>`count(*)::int` }).from(orgInvitations)
    .where(and(eq(orgInvitations.organisationId, orgId), isNull(orgInvitations.acceptedAt), isNull(orgInvitations.revokedAt), gt(orgInvitations.expiresAt, now)));
  const shared = await sharedCases(db, userId, orgId);
  const bills = await orgInvoices(db, userId, orgId);
  const employees = members.filter((m) => m.role === "employee");
  return {
    org: org!, role,
    counts: {
      employees: employees.length,
      consented: employees.filter((m) => m.consentAt).length,
      expired: permits.filter((p) => p.state === "expired").length,
      within30: permits.filter((p) => p.state === "within30").length,
      within90: permits.filter((p) => p.state === "within90").length,
      openInvitations: inv?.n ?? 0,
      openCases: shared.filter((c) => !["closed", "withdrawn"].includes(c.status)).length,
      unpaidInvoices: bills.filter((b) => b.status === "issued" || b.status === "partially_paid").length,
    },
    upcoming: permits.filter((p) => p.state !== "ok").slice(0, 10),
  };
}

export async function listMembers(db: DbLike, userId: string, orgId: string) {
  await requireOrgRole(db, userId, orgId, HR);
  return db
    .select({ id: organisationMembers.id, userId: organisationMembers.userId, role: organisationMembers.memberRole, consentAt: organisationMembers.employeeSharingConsentAt, email: users.email, name: profiles.displayName, joinedAt: organisationMembers.createdAt })
    .from(organisationMembers)
    .innerJoin(users, eq(users.id, organisationMembers.userId))
    .leftJoin(profiles, eq(profiles.userId, organisationMembers.userId))
    .where(eq(organisationMembers.organisationId, orgId))
    .orderBy(asc(organisationMembers.memberRole), asc(users.email));
}

const inviteInput = z.object({ email: z.email().trim().toLowerCase().max(320), role: z.enum(INVITE_ROLES) });
export async function invite(db: DbLike, userId: string, orgId: string, input: z.input<typeof inviteInput>, now = new Date()) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const d = inviteInput.parse(input);
  const [existing] = await db.select({ id: organisationMembers.id }).from(organisationMembers).innerJoin(users, eq(users.id, organisationMembers.userId))
    .where(and(eq(organisationMembers.organisationId, orgId), sql`lower(${users.email}) = ${d.email}`));
  if (existing) throw new EmployerError("already_member");
  const [open] = await db.select({ id: orgInvitations.id }).from(orgInvitations)
    .where(and(eq(orgInvitations.organisationId, orgId), eq(orgInvitations.email, d.email), isNull(orgInvitations.acceptedAt), isNull(orgInvitations.revokedAt), gt(orgInvitations.expiresAt, now)));
  if (open) throw new EmployerError("duplicate");
  const id = randomUUID();
  await db.insert(orgInvitations).values({ id, organisationId: orgId, email: d.email, memberRole: d.role, invitedBy: userId, expiresAt: new Date(now.getTime() + INVITE_DAYS * DAY) });
  await writeAudit(db, { actorId: userId, action: "org.invite", entityType: "organisation", entityId: orgId, after: { email: d.email, role: d.role } });
  const [org] = await db.select({ legalName: organisations.legalName }).from(organisations).where(eq(organisations.id, orgId));
  return { id, email: d.email, role: d.role, orgName: org!.legalName };
}

export async function listInvitations(db: DbLike, userId: string, orgId: string, now = new Date()) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  return db.select({ id: orgInvitations.id, email: orgInvitations.email, role: orgInvitations.memberRole, expiresAt: orgInvitations.expiresAt, createdAt: orgInvitations.createdAt })
    .from(orgInvitations)
    .where(and(eq(orgInvitations.organisationId, orgId), isNull(orgInvitations.acceptedAt), isNull(orgInvitations.revokedAt), gt(orgInvitations.expiresAt, now)))
    .orderBy(desc(orgInvitations.createdAt));
}

export async function revokeInvitation(db: DbLike, userId: string, orgId: string, invitationId: string, now = new Date()) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const r = await db.update(orgInvitations).set({ revokedAt: now })
    .where(and(eq(orgInvitations.id, invitationId), eq(orgInvitations.organisationId, orgId), isNull(orgInvitations.acceptedAt), isNull(orgInvitations.revokedAt)))
    .returning({ id: orgInvitations.id });
  if (!r.length) throw new EmployerError("not_found");
  await writeAudit(db, { actorId: userId, action: "org.invite.revoke", entityType: "organisation", entityId: orgId, after: { invitationId } });
}

export async function changeMemberRole(db: DbLike, userId: string, orgId: string, memberId: string, role: string) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const r = z.enum(INVITE_ROLES).parse(role);
  const [m] = await db.select().from(organisationMembers).where(and(eq(organisationMembers.id, memberId), eq(organisationMembers.organisationId, orgId)));
  if (!m) throw new EmployerError("not_found");
  if (m.memberRole === "owner" || m.userId === userId) throw new EmployerError("forbidden");
  await db.update(organisationMembers).set({ memberRole: r, ...(r !== "employee" ? { employeeSharingConsentAt: null } : {}) }).where(eq(organisationMembers.id, memberId)).catch((e) => {
    // Withdrawing consent is personal: when HR moves an employee into an HR role, clear it as the member is no longer an employee.
    throw e;
  });
  await writeAudit(db, { actorId: userId, action: "org.member.role", entityType: "organisation", entityId: orgId, before: { role: m.memberRole }, after: { memberId, role: r } });
}

export async function removeMember(db: DbLike, userId: string, orgId: string, memberId: string) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const [m] = await db.select().from(organisationMembers).where(and(eq(organisationMembers.id, memberId), eq(organisationMembers.organisationId, orgId)));
  if (!m) throw new EmployerError("not_found");
  if (m.memberRole === "owner" || m.userId === userId) throw new EmployerError("forbidden");
  await db.delete(organisationMembers).where(eq(organisationMembers.id, memberId));
  await writeAudit(db, { actorId: userId, action: "org.member.remove", entityType: "organisation", entityId: orgId, before: { memberId, role: m.memberRole } });
}

const permitInput = z.object({
  memberId: z.uuid(),
  permitType: z.enum(PERMIT_TYPES),
  countryCode: z.string().trim().toUpperCase().refine(isIsoCountry, "invalid_country"),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(500).optional().transform((v) => v || null),
});
export async function addPermit(db: DbLike, userId: string, orgId: string, input: z.input<typeof permitInput>) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const d = permitInput.parse(input);
  const [m] = await db.select({ role: organisationMembers.memberRole }).from(organisationMembers).where(and(eq(organisationMembers.id, d.memberId), eq(organisationMembers.organisationId, orgId)));
  if (!m) throw new EmployerError("not_found");
  if (m.role !== "employee") throw new EmployerError("not_employee");
  const id = randomUUID();
  await db.insert(employeePermits).values({ id, organisationId: orgId, ...d, createdBy: userId });
  await writeAudit(db, { actorId: userId, action: "org.permit.add", entityType: "employee_permit", entityId: id, after: d });
  return id;
}
export async function deletePermit(db: DbLike, userId: string, orgId: string, permitId: string) {
  await requireOrgRole(db, userId, orgId, MANAGERS);
  const r = await db.delete(employeePermits).where(and(eq(employeePermits.id, permitId), eq(employeePermits.organisationId, orgId))).returning({ id: employeePermits.id });
  if (!r.length) throw new EmployerError("not_found");
  await writeAudit(db, { actorId: userId, action: "org.permit.delete", entityType: "employee_permit", entityId: permitId });
}

export async function listPermits(db: DbLike, userId: string, orgId: string, now = new Date()) {
  await requireOrgRole(db, userId, orgId, HR);
  const rows = await db
    .select({ id: employeePermits.id, memberId: employeePermits.memberId, permitType: employeePermits.permitType, countryCode: employeePermits.countryCode, expiresOn: employeePermits.expiresOn, note: employeePermits.note, email: users.email, name: profiles.displayName })
    .from(employeePermits)
    .innerJoin(organisationMembers, eq(organisationMembers.id, employeePermits.memberId))
    .innerJoin(users, eq(users.id, organisationMembers.userId))
    .leftJoin(profiles, eq(profiles.userId, organisationMembers.userId))
    .where(eq(employeePermits.organisationId, orgId))
    .orderBy(asc(employeePermits.expiresOn));
  return rows.map((r) => ({ ...r, daysLeft: daysUntil(r.expiresOn, now), state: expiryState(r.expiresOn, now) }));
}

/** Cases linked to the organisation. RLS returns only those of employees who consented to sharing. */
export async function sharedCases(db: DbLike, userId: string, orgId: string) {
  await requireOrgRole(db, userId, orgId, HR);
  return db
    .select({
      id: cases.id, reference: cases.reference, status: cases.status, countryIso: countries.isoCode, openedAt: cases.createdAt, email: users.email, name: profiles.displayName,
      nextDeadline: sql<string | null>`(select min(d.due_at)::text from case_deadlines d where d.case_id = ${cases.id} and d.met_at is null)`,
    })
    .from(cases)
    .innerJoin(clients, eq(clients.id, cases.clientId))
    .innerJoin(users, eq(users.id, clients.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .innerJoin(countries, eq(countries.id, cases.destinationCountryId))
    .where(and(eq(cases.organisationId, orgId), isNull(cases.deletedAt)))
    .orderBy(desc(cases.createdAt));
}
void caseDeadlines;

/** Open document requests in cases that employees shared, so HR can remind people. Names of the documents only. */
export async function openDocumentRequests(db: DbLike, userId: string, orgId: string) {
  await requireOrgRole(db, userId, orgId, HR);
  return db.select({ id: documentRequests.id, reference: cases.reference, type: documentRequests.documentType, dueAt: documentRequests.dueAt, name: profiles.displayName, email: users.email })
    .from(documentRequests).innerJoin(cases, eq(cases.id, documentRequests.caseId)).innerJoin(clients, eq(clients.id, cases.clientId)).innerJoin(users, eq(users.id, clients.userId)).leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(cases.organisationId, orgId), isNull(cases.deletedAt), inArray(documentRequests.status, ["requested", "overdue"]))).orderBy(asc(documentRequests.dueAt)).limit(200);
}

export async function orgInvoices(db: DbLike, userId: string, orgId: string) {
  await requireOrgRole(db, userId, orgId, HR);
  return db.select({ id: invoices.id, number: invoices.number, status: invoices.status, currency: invoices.currency, total: invoices.total, amountPaid: invoices.amountPaid, issuedAt: invoices.issuedAt, dueAt: invoices.dueAt })
    .from(invoices)
    .where(and(eq(invoices.organisationId, orgId), sql`${invoices.status} <> 'draft'`))
    .orderBy(desc(invoices.issuedAt));
}

// ---------- Employee side ----------

export async function myInvitations(db: DbLike, now = new Date()) {
  return db
    .select({ id: orgInvitations.id, role: orgInvitations.memberRole, expiresAt: orgInvitations.expiresAt, orgName: organisations.legalName })
    .from(orgInvitations)
    .innerJoin(organisations, eq(organisations.id, orgInvitations.organisationId))
    .where(and(sql`lower(${orgInvitations.email}) = app_user_email()`, isNull(orgInvitations.acceptedAt), isNull(orgInvitations.revokedAt), gt(orgInvitations.expiresAt, now)));
}

const DB_ERRORS: Record<string, EmployerError["code"]> = {
  invitation_not_found: "not_found", invitation_closed: "invitation_closed", organisation_not_verified: "not_verified", already_member: "already_member",
  consent_is_personal: "forbidden", org_member_protected: "forbidden", org_owner_protected: "forbidden", member_not_employee: "not_employee",
};
export function mapDbError(e: unknown): EmployerError | null {
  const msg = `${(e as Error)?.message ?? ""} ${(e as { cause?: Error })?.cause?.message ?? ""}`;
  for (const [k, v] of Object.entries(DB_ERRORS)) if (msg.includes(k)) return new EmployerError(v);
  return null;
}

export async function acceptInvitation(db: DbLike, userId: string, invitationId: string) {
  try {
    await db.execute(sql`select app_accept_org_invitation(${invitationId}::uuid)`);
  } catch (e) {
    throw mapDbError(e) ?? e;
  }
  await writeAudit(db, { actorId: userId, action: "org.invite.accept", entityType: "org_invitation", entityId: invitationId });
}

/** The employee decides whether their employer's HR may see their case. */
export async function setSharingConsent(db: DbLike, userId: string, memberId: string, consent: boolean, now = new Date()) {
  const r = await db.update(organisationMembers).set({ employeeSharingConsentAt: consent ? now : null })
    .where(and(eq(organisationMembers.id, memberId), eq(organisationMembers.userId, userId), eq(organisationMembers.memberRole, "employee")))
    .returning({ id: organisationMembers.id, orgId: organisationMembers.organisationId });
  if (!r.length) throw new EmployerError("not_found");
  await writeAudit(db, { actorId: userId, action: consent ? "org.consent.give" : "org.consent.withdraw", entityType: "organisation", entityId: r[0]!.orgId });
}

export async function myMemberships(db: DbLike, userId: string) {
  return db
    .select({ id: organisationMembers.id, orgId: organisations.id, orgName: organisations.legalName, status: organisations.status, role: organisationMembers.memberRole, consentAt: organisationMembers.employeeSharingConsentAt })
    .from(organisationMembers)
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(eq(organisationMembers.userId, userId))
    .orderBy(asc(organisations.legalName));
}

export async function myPermits(db: DbLike, userId: string, now = new Date()) {
  const rows = await db
    .select({ id: employeePermits.id, orgName: organisations.legalName, permitType: employeePermits.permitType, countryCode: employeePermits.countryCode, expiresOn: employeePermits.expiresOn })
    .from(employeePermits)
    .innerJoin(organisationMembers, eq(organisationMembers.id, employeePermits.memberId))
    .innerJoin(organisations, eq(organisations.id, employeePermits.organisationId))
    .where(eq(organisationMembers.userId, userId))
    .orderBy(asc(employeePermits.expiresOn));
  return rows.map((r) => ({ ...r, daysLeft: daysUntil(r.expiresOn, now), state: expiryState(r.expiresOn, now) }));
}

export async function leaveOrganisation(db: DbLike, userId: string, memberId: string) {
  const [m] = await db.select().from(organisationMembers).where(and(eq(organisationMembers.id, memberId), eq(organisationMembers.userId, userId)));
  if (!m) throw new EmployerError("not_found");
  if (m.memberRole === "owner") throw new EmployerError("forbidden");
  await db.delete(organisationMembers).where(eq(organisationMembers.id, memberId));
  await writeAudit(db, { actorId: userId, action: "org.member.leave", entityType: "organisation", entityId: m.organisationId });
}

// ---------- Platform staff ----------

export function requireFinance(actor: Actor) {
  if (!can(actor.roles, "invoice:manage") && !actor.roles.includes("super_admin") && !actor.roles.includes("platform_admin")) throw new ForbiddenError("invoice:manage");
}

export const invoiceInput = z.object({
  currency: z.string().trim().toUpperCase().length(3),
  taxRate: z.coerce.number().min(0).max(1).default(0),
  dueDays: z.coerce.number().int().min(0).max(120).default(14),
  items: z.array(z.object({ description: z.string().trim().min(2).max(300), quantity: z.coerce.number().positive().max(10000), unitAmount: z.coerce.number().positive().max(1e14) })).min(1).max(20),
});
export const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/** Finance staff create a corporate invoice as a draft; issuing it makes it visible to the employer. */
export async function createOrgInvoice(db: DbLike, actor: Actor, orgId: string, input: z.input<typeof invoiceInput>) {
  requireFinance(actor);
  const d = invoiceInput.parse(input);
  const [org] = await db.select({ status: organisations.status, type: organisations.type }).from(organisations).where(eq(organisations.id, orgId));
  if (!org) throw new EmployerError("not_found");
  if (org.status !== "verified") throw new EmployerError("not_verified");
  const lines = d.items.map((i) => ({ ...i, amount: i.quantity * i.unitAmount }));
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const tax = subtotal * d.taxRate;
  const id = randomUUID();
  const number = `INV-${new Date().getUTCFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  await db.insert(invoices).values({ id, number, organisationId: orgId, currency: d.currency, subtotal: money(subtotal), taxTotal: money(tax), total: money(subtotal + tax), status: "draft", dueAt: null });
  await db.insert(invoiceItems).values(lines.map((l) => ({ invoiceId: id, description: l.description, quantity: String(l.quantity), unitAmount: money(l.unitAmount), taxRate: String(d.taxRate), amount: money(l.amount) })));
  await writeAudit(db, { actorId: actor.userId, action: "invoice.create", entityType: "invoice", entityId: id, after: { number, orgId, total: money(subtotal + tax), currency: d.currency } });
  return { id, number, dueDays: d.dueDays };
}

export async function issueInvoice(db: DbLike, actor: Actor, invoiceId: string, dueDays = 14, now = new Date()) {
  requireFinance(actor);
  const r = await db.update(invoices).set({ status: "issued", issuedAt: now, dueAt: new Date(now.getTime() + dueDays * DAY) })
    .where(and(eq(invoices.id, invoiceId), eq(invoices.status, "draft"))).returning({ id: invoices.id, orgId: invoices.organisationId });
  if (!r.length) throw new EmployerError("invalid_state");
  await writeAudit(db, { actorId: actor.userId, action: "invoice.issue", entityType: "invoice", entityId: invoiceId });
}

export async function staffOrgInvoices(db: DbLike, actor: Actor, orgId: string) {
  requireFinance(actor);
  return db.select({ id: invoices.id, number: invoices.number, status: invoices.status, currency: invoices.currency, total: invoices.total, issuedAt: invoices.issuedAt, dueAt: invoices.dueAt, createdAt: invoices.createdAt })
    .from(invoices).where(eq(invoices.organisationId, orgId)).orderBy(desc(invoices.createdAt));
}

export async function getInvoice(db: DbLike, invoiceId: string) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!inv) return null;
  const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
  const [org] = inv.organisationId ? await db.select({ legalName: organisations.legalName, registrationNumber: organisations.registrationNumber, countryCode: organisations.countryCode }).from(organisations).where(eq(organisations.id, inv.organisationId)) : [];
  return { ...inv, items, org: org ?? null };
}

/** Staff link a case to the employer that sponsors it. The client must be an employee of that organisation. */
export async function linkCaseToOrganisation(db: DbLike, actor: Actor, caseId: string, orgId: string | null) {
  if (!actor.roles.some((r) => r === "super_admin" || r === "platform_admin" || r === "compliance_admin")) throw new ForbiddenError("case:assign");
  const [c] = await db.select({ clientId: cases.clientId, orgId: cases.organisationId }).from(cases).where(eq(cases.id, caseId));
  if (!c) throw new EmployerError("not_found");
  if (orgId) {
    const [m] = await db.select({ id: organisationMembers.id }).from(organisationMembers).innerJoin(clients, eq(clients.userId, organisationMembers.userId))
      .where(and(eq(organisationMembers.organisationId, orgId), eq(clients.id, c.clientId), eq(organisationMembers.memberRole, "employee")));
    if (!m) throw new EmployerError("not_employee");
  }
  await db.update(cases).set({ organisationId: orgId }).where(eq(cases.id, caseId));
  await writeAudit(db, { actorId: actor.userId, action: "case.organisation", entityType: "case", entityId: caseId, before: { orgId: c.orgId }, after: { orgId } });
}

/** Employer organisations that a client belongs to as an employee (for the staff case page). */
export async function employersOfClient(db: DbLike, clientId: string) {
  return db.select({ id: organisations.id, legalName: organisations.legalName })
    .from(organisationMembers)
    .innerJoin(clients, eq(clients.userId, organisationMembers.userId))
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(clients.id, clientId), eq(organisationMembers.memberRole, "employee"), eq(organisations.status, "verified")));
}

// ---------- Reminders (scheduled job) ----------

export interface ReminderMail { to: string; subject: string; text: string; templateKey: string }

/**
 * Sends one reminder per permit per threshold (90, 60, 30, 7 days and on the day of expiry): an in-app
 * notification to the employee and to the organisation's owners and HR admins, plus an email through `send`.
 * Idempotent: a reminder already recorded in expiry_reminders is not sent again. Must run as platform staff.
 */
export async function sendExpiryReminders(db: DbLike, send: (m: ReminderMail) => Promise<unknown>, now = new Date(), baseUrl = "") {
  const due = await db
    .select({ id: employeePermits.id, orgId: employeePermits.organisationId, orgName: organisations.legalName, permitType: employeePermits.permitType, countryCode: employeePermits.countryCode, expiresOn: employeePermits.expiresOn, employeeId: organisationMembers.userId })
    .from(employeePermits)
    .innerJoin(organisationMembers, eq(organisationMembers.id, employeePermits.memberId))
    .innerJoin(organisations, eq(organisations.id, employeePermits.organisationId))
    .where(and(eq(organisations.status, "verified"), sql`${employeePermits.expiresOn} <= (${now.toISOString().slice(0, 10)}::date + 90)`, sql`${employeePermits.expiresOn} >= ${now.toISOString().slice(0, 10)}::date`));
  let sent = 0;
  for (const p of due) {
    const left = daysUntil(p.expiresOn, now);
    const threshold = [...REMINDER_DAYS].reverse().find((t) => left <= t);
    if (threshold === undefined) continue;
    const ins = await db.insert(expiryReminders).values({ permitId: p.id, daysBefore: threshold, expiresOn: p.expiresOn }).onConflictDoNothing().returning({ id: expiryReminders.id });
    if (!ins.length) continue;
    const managers = await db.select({ userId: organisationMembers.userId }).from(organisationMembers)
      .where(and(eq(organisationMembers.organisationId, p.orgId), inArray(organisationMembers.memberRole, ["owner", "hr_admin"])));
    const recipients = [...new Set([p.employeeId, ...managers.map((m) => m.userId)])];
    const payload = { orgName: p.orgName, permitType: p.permitType, countryCode: p.countryCode, expiresOn: p.expiresOn, daysLeft: left };
    for (const uid of recipients) {
      const isEmployee = uid === p.employeeId;
      await db.insert(notifications).values({ userId: uid, channel: "in_app", templateKey: "permit_expiry", payload, linkPath: isEmployee ? "/account/organisation" : `/account/employer/${p.orgId}`, status: "sent" });
      const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, uid));
      if (u) {
        await send({
          to: u.email, templateKey: "permit_expiry",
          subject: `یادآوری انقضا / Expiry reminder: ${p.permitType} (${p.countryCode}) ${p.expiresOn}`,
          text: `${p.orgName}\n${p.permitType} · ${p.countryCode}\nتاریخ انقضا / Expires on: ${p.expiresOn} (${left} روز / days)\n\n${baseUrl}${isEmployee ? "/fa/account/organisation" : `/fa/account/employer/${p.orgId}`}`,
        });
      }
    }
    sent++;
  }
  return { checked: due.length, sent };
}

// ---------- Notifications ----------

export async function myNotifications(db: DbLike, userId: string, limit = 50) {
  return db.select({ id: notifications.id, templateKey: notifications.templateKey, payload: notifications.payload, linkPath: notifications.linkPath, readAt: notifications.readAt, createdAt: notifications.createdAt })
    .from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.channel, "in_app"))).orderBy(desc(notifications.createdAt)).limit(limit);
}
export async function unreadCount(db: DbLike, userId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.channel, "in_app"), isNull(notifications.readAt)));
  return r?.n ?? 0;
}
export async function markAllRead(db: DbLike, userId: string, now = new Date()) {
  await db.update(notifications).set({ readAt: now }).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}
