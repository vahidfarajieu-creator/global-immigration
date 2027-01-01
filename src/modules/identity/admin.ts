import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { organisationMembers, organisations, profiles, roles, sessions, userRoles, users } from "@/db/schema";
import { assertCan, can, ForbiddenError } from "@/lib/rbac/permissions";
import { STAFF_ROLES, type RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "./types";

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export class AdminError extends Error {
  constructor(public code: "not_found" | "self_change" | "not_assignable" | "last_super_admin" | "already_member" | "invalid_state") {
    super(code);
  }
}

/** Roles that staff administration may grant by hand. Employer roles come only from organisation verification. */
export const ASSIGNABLE_ROLES: readonly RoleKey[] = STAFF_ROLES;
const TOP_ROLES: readonly RoleKey[] = ["super_admin", "platform_admin"];

export function canGrant(actor: readonly RoleKey[], role: RoleKey): boolean {
  if (!ASSIGNABLE_ROLES.includes(role)) return false;
  if (TOP_ROLES.includes(role)) return can(actor, "role:manage");
  return can(actor, "staff:manage");
}

// ---------- Users ----------

export async function searchUsers(db: DbLike, actor: Actor, q: string, limit = 50) {
  assertCan(actor.roles, "user:manage");
  const term = q.trim().slice(0, 100);
  const rows = await db
    .select({ id: users.id, email: users.email, status: users.status, mfaEnabled: users.mfaEnabled, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt, displayName: profiles.displayName })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(isNull(users.deletedAt), term ? ilike(users.email, `%${term.replace(/[%_\\]/g, "\\$&")}%`) : undefined))
    .orderBy(desc(users.createdAt))
    .limit(limit);
  const ids = rows.map((r) => r.id);
  const rs = ids.length
    ? await db.select({ userId: userRoles.userId, key: roles.key }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(inArray(userRoles.userId, ids))
    : [];
  return rows.map((r) => ({ ...r, roles: rs.filter((x) => x.userId === r.id).map((x) => x.key) }));
}

export async function getUserForAdmin(db: DbLike, actor: Actor, userId: string) {
  assertCan(actor.roles, "user:manage");
  const [u] = await db
    .select({ id: users.id, email: users.email, status: users.status, emailVerifiedAt: users.emailVerifiedAt, mfaEnabled: users.mfaEnabled, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt, displayName: profiles.displayName })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, userId));
  if (!u) throw new AdminError("not_found");
  const rs = await db
    .select({ key: roles.key, organisationId: userRoles.organisationId, grantedAt: userRoles.grantedAt, orgName: organisations.legalName })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(organisations, eq(organisations.id, userRoles.organisationId))
    .where(eq(userRoles.userId, userId));
  return { ...u, roles: rs };
}

export async function grantRole(db: DbLike, actor: Actor, userId: string, role: RoleKey) {
  if (actor.userId === userId) throw new AdminError("self_change");
  if (!ASSIGNABLE_ROLES.includes(role)) throw new AdminError("not_assignable");
  if (!canGrant(actor.roles, role)) throw new ForbiddenError(TOP_ROLES.includes(role) ? "role:manage" : "staff:manage");
  const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  if (!r || !u) throw new AdminError("not_found");
  await db.insert(userRoles).values({ userId, roleId: r.id, grantedBy: actor.userId }).onConflictDoNothing();
  await writeAudit(db, { actorId: actor.userId, action: "role.grant", entityType: "user", entityId: userId, after: { role } });
}

export async function revokeRole(db: DbLike, actor: Actor, userId: string, role: RoleKey) {
  if (actor.userId === userId) throw new AdminError("self_change");
  if (!canGrant(actor.roles, role)) throw new ForbiddenError(TOP_ROLES.includes(role) ? "role:manage" : "staff:manage");
  const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  if (!r) throw new AdminError("not_found");
  if (role === "super_admin") {
    const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(userRoles).where(eq(userRoles.roleId, r.id))) as [{ n: number }];
    if (n <= 1) throw new AdminError("last_super_admin");
  }
  await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, r.id), isNull(userRoles.organisationId)));
  // Signing out forces the change to apply immediately on every device.
  await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  await writeAudit(db, { actorId: actor.userId, action: "role.revoke", entityType: "user", entityId: userId, before: { role } });
}

export async function setUserStatus(db: DbLike, actor: Actor, userId: string, status: "active" | "suspended") {
  assertCan(actor.roles, "user:manage");
  if (actor.userId === userId) throw new AdminError("self_change");
  const target = await db.select({ key: roles.key }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(userRoles.userId, userId));
  // Only a super admin may suspend another top-level administrator.
  if (target.some((t) => TOP_ROLES.includes(t.key)) && !can(actor.roles, "role:manage")) throw new ForbiddenError("role:manage");
  const [u] = await db.update(users).set({ status }).where(eq(users.id, userId)).returning({ id: users.id });
  if (!u) throw new AdminError("not_found");
  if (status === "suspended") await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  await writeAudit(db, { actorId: actor.userId, action: `user.${status === "active" ? "reactivate" : "suspend"}`, entityType: "user", entityId: userId });
}

// ---------- Organisations ----------

export const ORG_TYPES = ["employer", "law_firm"] as const;
export const organisationInput = z.object({
  type: z.enum(ORG_TYPES),
  legalName: z.string().trim().min(2).max(300),
  tradingName: z.string().trim().max(300).optional().transform((v) => v || null),
  registrationNumber: z.string().trim().min(2).max(100),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
});

/** A signed-in user registers an organisation; it stays "pending verification" until staff check it. */
export async function registerOrganisation(db: DbLike, userId: string, input: z.input<typeof organisationInput>) {
  const d = organisationInput.parse({ ...input, countryCode: String(input.countryCode ?? "").toUpperCase() });
  const pending = await db
    .select({ id: organisations.id })
    .from(organisationMembers)
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(organisationMembers.userId, userId), eq(organisationMembers.memberRole, "owner"), eq(organisations.status, "pending_verification")));
  if (pending.length) throw new AdminError("already_member");
  // No RETURNING: the registrant can read the organisation only once they are its member.
  const org = { id: randomUUID() };
  await db.insert(organisations).values({ ...d, id: org.id });
  await db.insert(organisationMembers).values({ organisationId: org.id, userId, memberRole: "owner" });
  await writeAudit(db, { actorId: userId, action: "org.register", entityType: "organisation", entityId: org.id, after: d });
  return org.id;
}

export async function myOrganisations(db: DbLike, userId: string) {
  return db
    .select({ id: organisations.id, type: organisations.type, legalName: organisations.legalName, status: organisations.status, memberRole: organisationMembers.memberRole, createdAt: organisations.createdAt })
    .from(organisationMembers)
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(organisationMembers.userId, userId), isNull(organisations.deletedAt)))
    .orderBy(desc(organisations.createdAt));
}

export async function listOrganisations(db: DbLike, actor: Actor) {
  assertCan(actor.roles, "org:verify");
  return db
    .select({
      id: organisations.id, type: organisations.type, legalName: organisations.legalName, tradingName: organisations.tradingName,
      registrationNumber: organisations.registrationNumber, countryCode: organisations.countryCode, status: organisations.status,
      createdAt: organisations.createdAt, verifiedAt: organisations.verifiedAt,
      ownerEmail: sql<string | null>`(select u.email from organisation_members m join users u on u.id = m.user_id where m.organisation_id = "organisations"."id" and m.member_role = 'owner' order by m.created_at limit 1)`,
    })
    .from(organisations)
    .where(and(isNull(organisations.deletedAt), sql`${organisations.type} <> 'platform'`))
    .orderBy(sql`${organisations.status} = 'pending_verification' desc`, asc(organisations.createdAt));
}

/**
 * Staff verify or reject an organisation. The registrant cannot verify their own organisation.
 * On verification, owners of an employer organisation receive the employer_admin role scoped to it.
 */
export async function decideOrganisation(db: DbLike, actor: Actor, orgId: string, decision: "verified" | "rejected" | "suspended", now = new Date()) {
  assertCan(actor.roles, "org:verify");
  const [org] = await db.select().from(organisations).where(eq(organisations.id, orgId));
  if (!org) throw new AdminError("not_found");
  const members = await db.select().from(organisationMembers).where(eq(organisationMembers.organisationId, orgId));
  if (members.some((m) => m.userId === actor.userId)) throw new AdminError("self_change");
  if (decision !== "suspended" && org.status !== "pending_verification") throw new AdminError("invalid_state");
  await db
    .update(organisations)
    .set({ status: decision, verifiedAt: decision === "verified" ? now : org.verifiedAt, verifiedBy: decision === "verified" ? actor.userId : org.verifiedBy })
    .where(eq(organisations.id, orgId));
  const [employerRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "employer_admin"));
  if (decision === "verified" && org.type === "employer" && employerRole) {
    for (const m of members.filter((m) => m.memberRole === "owner" || m.memberRole === "hr_admin")) {
      await db.insert(userRoles).values({ userId: m.userId, roleId: employerRole.id, organisationId: orgId, grantedBy: actor.userId }).onConflictDoNothing();
    }
  }
  if (decision === "suspended" && employerRole) {
    await db.delete(userRoles).where(and(eq(userRoles.organisationId, orgId), eq(userRoles.roleId, employerRole.id)));
  }
  await writeAudit(db, { actorId: actor.userId, action: `org.${decision}`, entityType: "organisation", entityId: orgId, before: { status: org.status }, after: { status: decision } });
}
