import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { accessLogs, cases, clientNationalities, clients, countries, documents, immigrationRoutes, invoices, appointments, profiles, routeSources, routeVersions, users } from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import type { DbLike } from "@/modules/identity/types";
import type { Actor } from "./settings";

const like = (q: string) => `%${q.trim().replace(/[\\%_]/g, "\\$&")}%`;

/** Client search for staff. Opening a client file is written to the access log. */
export async function searchClients(db: DbLike, actor: Actor, q = "") {
  assertCan(actor.roles, "client:read:any");
  return db.select({ id: clients.id, email: users.email, name: profiles.displayName, residence: clients.countryOfResidence, createdAt: clients.createdAt, cases: sql<number>`(select count(*)::int from ${cases} c where c.client_id = ${clients.id} and c.deleted_at is null)` })
    .from(clients).innerJoin(users, eq(users.id, clients.userId)).leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(isNull(clients.deletedAt), q.trim() ? or(ilike(users.email, like(q)), ilike(profiles.displayName, like(q)), ilike(profiles.familyName, like(q))) : undefined))
    .orderBy(desc(clients.createdAt)).limit(100);
}

export async function clientFile(db: DbLike, actor: Actor, clientId: string, ip: string | null = null) {
  assertCan(actor.roles, "client:read:any");
  const [c] = await db.select({ id: clients.id, userId: users.id, email: users.email, phone: users.phone, status: users.status, name: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName, residence: clients.countryOfResidence, maritalStatus: clients.maritalStatus, occupation: clients.occupation, createdAt: clients.createdAt })
    .from(clients).innerJoin(users, eq(users.id, clients.userId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(and(eq(clients.id, clientId), isNull(clients.deletedAt)));
  if (!c) return null;
  await db.insert(accessLogs).values({ userId: actor.userId, resourceType: "client", resourceId: clientId, action: "view", granted: true, ipAddress: ip });
  return {
    ...c,
    nationalities: (await db.select({ code: clientNationalities.countryCode }).from(clientNationalities).where(eq(clientNationalities.clientId, clientId))).map((n) => n.code),
    cases: await db.select({ id: cases.id, reference: cases.reference, status: cases.status, iso: countries.isoCode, createdAt: cases.createdAt }).from(cases).innerJoin(countries, eq(countries.id, cases.destinationCountryId)).where(and(eq(cases.clientId, clientId), isNull(cases.deletedAt))).orderBy(desc(cases.createdAt)),
    documents: await db.select({ id: documents.id, title: documents.title, type: documents.documentType, status: documents.status, createdAt: documents.createdAt }).from(documents).where(and(eq(documents.ownerClientId, clientId), isNull(documents.deletedAt))).orderBy(desc(documents.createdAt)).limit(100),
    invoices: await db.select({ id: invoices.id, number: invoices.number, status: invoices.status, total: invoices.total, currency: invoices.currency }).from(invoices).where(eq(invoices.clientId, clientId)).orderBy(desc(invoices.createdAt)).limit(50),
    appointments: await db.select({ id: appointments.id, startsAt: appointments.startsAt, status: appointments.status }).from(appointments).where(eq(appointments.clientId, clientId)).orderBy(desc(appointments.startsAt)).limit(50),
  };
}

export const DOC_FILTERS = ["to_review", "accepted", "rejected", "expired", "blocked", "all"] as const;
export type DocFilter = (typeof DOC_FILTERS)[number];
export async function allDocuments(db: DbLike, actor: Actor, filter: DocFilter = "to_review", q = "") {
  assertCan(actor.roles, "document:read:any");
  const by = { to_review: ["available", "under_review"], accepted: ["accepted"], rejected: ["rejected"], expired: ["expired"], blocked: ["quarantined", "scanning", "uploaded"] } as const;
  return db.select({ id: documents.id, title: documents.title, type: documents.documentType, status: documents.status, createdAt: documents.createdAt, expiresOn: documents.expiresOn, caseId: documents.caseId, caseRef: cases.reference, owner: users.email })
    .from(documents).leftJoin(cases, eq(cases.id, documents.caseId)).leftJoin(clients, eq(clients.id, documents.ownerClientId)).leftJoin(users, eq(users.id, clients.userId))
    .where(and(isNull(documents.deletedAt), filter === "all" ? undefined : inArray(documents.status, [...by[filter]]), q.trim() ? or(ilike(documents.title, like(q)), ilike(users.email, like(q)), ilike(cases.reference, like(q))) : undefined))
    .orderBy(desc(documents.createdAt)).limit(200);
}

/** Every official source behind the country information, oldest check first. */
export async function allSources(db: DbLike, actor: Actor, filter: "all" | "unverified" | "attention" = "all") {
  assertCan(actor.roles, "route:read");
  return db.select({ id: routeSources.id, title: routeSources.title, url: routeSources.url, publisher: routeSources.publisher, status: routeSources.verificationStatus, verifiedAt: routeSources.verifiedAt, checkedAt: routeSources.lastCheckedAt, routeId: immigrationRoutes.id, routeName: immigrationRoutes.officialName, versionStatus: routeVersions.status, iso: countries.isoCode })
    .from(routeSources).innerJoin(routeVersions, eq(routeVersions.id, routeSources.routeVersionId)).innerJoin(immigrationRoutes, eq(immigrationRoutes.id, routeVersions.routeId)).innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .where(and(inArray(routeVersions.status, ["draft", "in_review", "published"]), filter === "unverified" ? eq(routeSources.verificationStatus, "unverified") : filter === "attention" ? inArray(routeSources.verificationStatus, ["outdated", "rejected"]) : undefined))
    .orderBy(asc(routeSources.verifiedAt), asc(countries.isoCode)).limit(400);
}
