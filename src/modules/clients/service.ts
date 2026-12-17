import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  clientAddresses, clientNationalities, clients, dependants, organisationMembers, organisations, profiles, userConsents,
} from "@/db/schema";
import { isIsoCountry } from "@/lib/geo/countries";
import { decryptField, encryptField } from "@/lib/crypto";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

/**
 * Client self-service records. Every function must run inside withRequestContext for the signed-in user:
 * row-level security limits each query to that user's own rows, and the service adds the same filter as a
 * second line of defence.
 */
export class ClientError extends Error {
  constructor(public code: "not_found" | "duplicate" | "consent_required" | "invalid_input") {
    super(code);
  }
}

const iso = z.string().trim().toUpperCase().refine(isIsoCountry, "invalid_country");
const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).transform((v) => v || null);
const pastDate = optionalDate.refine((v) => !v || new Date(v) <= new Date(), "future_date");

export const MARITAL_STATUSES = ["single", "married", "civil_partnership", "divorced", "widowed", "separated"] as const;
export const RELATIONSHIPS = ["spouse", "partner", "child", "parent", "sibling", "other"] as const;
export const ADDRESS_KINDS = ["residential", "postal", "previous"] as const;
export const ACQUIRED_BY = ["birth", "descent", "naturalisation", "marriage", "other"] as const;

/** Returns the caller's client id, creating the client record on first use. */
export async function ensureClient(db: DbLike, userId: string): Promise<string> {
  const [c] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.userId, userId), isNull(clients.deletedAt)));
  if (c) return c.id;
  const [n] = await db.insert(clients).values({ userId }).onConflictDoNothing().returning({ id: clients.id });
  if (n) return n.id;
  const [again] = await db.select({ id: clients.id }).from(clients).where(eq(clients.userId, userId));
  return again!.id;
}

async function clientIdOf(db: DbLike, userId: string) {
  const [c] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.userId, userId), isNull(clients.deletedAt)));
  return c?.id ?? null;
}

export const personalInput = z.object({
  dateOfBirth: pastDate,
  countryOfResidence: iso.optional().or(z.literal("")).transform((v) => v || null),
  maritalStatus: z.enum(MARITAL_STATUSES).optional().or(z.literal("")).transform((v) => v || null),
  occupation: optionalText(200),
});
export async function updatePersonal(db: DbLike, userId: string, input: z.input<typeof personalInput>) {
  const d = personalInput.parse(input);
  const clientId = await ensureClient(db, userId);
  await db.update(clients).set({ countryOfResidence: d.countryOfResidence, maritalStatus: d.maritalStatus, occupation: d.occupation }).where(and(eq(clients.id, clientId), eq(clients.userId, userId)));
  await db.insert(profiles).values({ userId, dateOfBirth: d.dateOfBirth }).onConflictDoUpdate({ target: profiles.userId, set: { dateOfBirth: d.dateOfBirth } });
  await writeAudit(db, { actorId: userId, action: "client.personal.update", entityType: "client", entityId: clientId });
}

export const nationalityInput = z.object({
  countryCode: iso,
  acquiredBy: z.enum(ACQUIRED_BY).optional().or(z.literal("")).transform((v) => v || null),
  passportNumber: z.string().trim().toUpperCase().max(20).regex(/^[A-Z0-9]*$/, "passport_format").optional().transform((v) => v || null),
  passportExpiry: optionalDate,
  isPrimary: z.boolean().default(false),
});
export async function addNationality(db: DbLike, userId: string, input: z.input<typeof nationalityInput>) {
  const d = nationalityInput.parse(input);
  const clientId = await ensureClient(db, userId);
  if (d.isPrimary) await db.update(clientNationalities).set({ isPrimary: false }).where(eq(clientNationalities.clientId, clientId));
  const [row] = await db
    .insert(clientNationalities)
    .values({
      clientId, countryCode: d.countryCode, acquiredBy: d.acquiredBy, passportExpiry: d.passportExpiry, isPrimary: d.isPrimary,
      // Passport numbers are encrypted before they reach the database.
      passportNumberEncrypted: d.passportNumber ? encryptField(d.passportNumber) : null,
    })
    .onConflictDoNothing()
    .returning({ id: clientNationalities.id });
  if (!row) throw new ClientError("duplicate");
  await writeAudit(db, { actorId: userId, action: "client.nationality.add", entityType: "client", entityId: clientId, after: { countryCode: d.countryCode } });
}

export const addressInput = z.object({
  kind: z.enum(ADDRESS_KINDS),
  line1: z.string().trim().min(2).max(300),
  line2: optionalText(300),
  city: z.string().trim().min(1).max(120),
  region: optionalText(120),
  postalCode: optionalText(32),
  countryCode: iso,
  validFrom: optionalDate,
  validTo: optionalDate,
});
export async function addAddress(db: DbLike, userId: string, input: z.input<typeof addressInput>) {
  const d = addressInput.parse(input);
  if (d.validFrom && d.validTo && d.validTo < d.validFrom) throw new ClientError("invalid_input");
  const clientId = await ensureClient(db, userId);
  await db.insert(clientAddresses).values({ clientId, ...d });
  await writeAudit(db, { actorId: userId, action: "client.address.add", entityType: "client", entityId: clientId });
}

export const dependantInput = z.object({
  relationship: z.enum(RELATIONSHIPS),
  givenName: z.string().trim().min(1).max(120),
  familyName: z.string().trim().min(1).max(120),
  dateOfBirth: pastDate,
  nationalityCode: iso.optional().or(z.literal("")).transform((v) => v || null),
});
export async function addDependant(db: DbLike, userId: string, input: z.input<typeof dependantInput>) {
  const d = dependantInput.parse(input);
  const clientId = await ensureClient(db, userId);
  await db.insert(dependants).values({ clientId, ...d });
  await writeAudit(db, { actorId: userId, action: "client.dependant.add", entityType: "client", entityId: clientId });
}

export type RecordKind = "nationality" | "address" | "dependant";
/** Removes one of the caller's own records. Scoped by the caller's client id; unknown ids do nothing. */
export async function removeRecord(db: DbLike, userId: string, kind: RecordKind, id: string) {
  const clientId = await clientIdOf(db, userId);
  if (!clientId || !/^[0-9a-f-]{36}$/i.test(id)) throw new ClientError("not_found");
  const removed =
    kind === "nationality"
      ? await db.delete(clientNationalities).where(and(eq(clientNationalities.id, id), eq(clientNationalities.clientId, clientId))).returning({ id: clientNationalities.id })
      : kind === "address"
        ? await db.delete(clientAddresses).where(and(eq(clientAddresses.id, id), eq(clientAddresses.clientId, clientId))).returning({ id: clientAddresses.id })
        : await db.update(dependants).set({ deletedAt: new Date() }).where(and(eq(dependants.id, id), eq(dependants.clientId, clientId), isNull(dependants.deletedAt))).returning({ id: dependants.id });
  if (!removed.length) throw new ClientError("not_found");
  await writeAudit(db, { actorId: userId, action: `client.${kind}.remove`, entityType: "client", entityId: clientId, after: { id } });
}

export const maskPassport = (n: string) => (n.length <= 3 ? "•••" : `${"•".repeat(Math.min(n.length - 3, 6))}${n.slice(-3)}`);

export async function getRecords(db: DbLike, userId: string) {
  const [profile] = await db.select({ dateOfBirth: profiles.dateOfBirth, givenName: profiles.givenName, familyName: profiles.familyName }).from(profiles).where(eq(profiles.userId, userId));
  const [client] = await db.select().from(clients).where(and(eq(clients.userId, userId), isNull(clients.deletedAt)));
  if (!client) return { profile: profile ?? null, client: null, nationalities: [], addresses: [], dependants: [] };
  const [nat, addr, deps] = await Promise.all([
    db.select().from(clientNationalities).where(eq(clientNationalities.clientId, client.id)).orderBy(desc(clientNationalities.isPrimary), asc(clientNationalities.createdAt)),
    db.select().from(clientAddresses).where(eq(clientAddresses.clientId, client.id)).orderBy(asc(clientAddresses.createdAt)),
    db.select().from(dependants).where(and(eq(dependants.clientId, client.id), isNull(dependants.deletedAt))).orderBy(asc(dependants.createdAt)),
  ]);
  return {
    profile: profile ?? null,
    client: { id: client.id, countryOfResidence: client.countryOfResidence, maritalStatus: client.maritalStatus, occupation: client.occupation },
    nationalities: nat.map(({ passportNumberEncrypted, ...n }) => ({ ...n, passportMasked: passportNumberEncrypted ? maskPassport(decryptField(passportNumberEncrypted)) : null })),
    addresses: addr,
    dependants: deps.map(({ deletedAt: _d, ...x }) => x),
  };
}

// ---------- Consents ----------

/** Consents a person can give or withdraw at any time. "privacy" is required to hold an account. */
export const OPTIONAL_CONSENTS = ["marketing", "ai_processing"] as const;
export type OptionalConsent = (typeof OPTIONAL_CONSENTS)[number];
export const CONSENT_DOCUMENT_VERSION = "2026-12";

export async function listConsents(db: DbLike, userId: string) {
  return db.select().from(userConsents).where(eq(userConsents.userId, userId)).orderBy(desc(userConsents.grantedAt));
}

export async function setConsent(db: DbLike, userId: string, type: OptionalConsent, give: boolean, meta: { locale: string; ip?: string | null }) {
  if (!OPTIONAL_CONSENTS.includes(type)) throw new ClientError("invalid_input");
  const active = await db.select({ id: userConsents.id }).from(userConsents).where(and(eq(userConsents.userId, userId), eq(userConsents.consentType, type), isNull(userConsents.withdrawnAt)));
  if (give && active.length === 0) {
    await db.insert(userConsents).values({ userId, consentType: type, documentVersion: CONSENT_DOCUMENT_VERSION, locale: meta.locale, ipAddress: meta.ip ?? null });
  } else if (!give && active.length) {
    await db.update(userConsents).set({ withdrawnAt: new Date() }).where(and(eq(userConsents.userId, userId), eq(userConsents.consentType, type), isNull(userConsents.withdrawnAt)));
  } else return;
  await writeAudit(db, { actorId: userId, action: `consent.${give ? "grant" : "withdraw"}`, entityType: "user", entityId: userId, after: { type } });
}

/** Counts for the client dashboard; all from live data. */
export async function dashboardSummary(db: DbLike, userId: string) {
  const clientId = await clientIdOf(db, userId);
  const count = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const [orgs] = await db.select({ n: sql<number>`count(*)::int` }).from(organisationMembers).innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId)).where(eq(organisationMembers.userId, userId));
  if (!clientId) return { nationalities: 0, addresses: 0, dependants: 0, organisations: orgs?.n ?? 0, hasRecord: false };
  return {
    nationalities: await count(db.select({ n: sql<number>`count(*)::int` }).from(clientNationalities).where(eq(clientNationalities.clientId, clientId))),
    addresses: await count(db.select({ n: sql<number>`count(*)::int` }).from(clientAddresses).where(eq(clientAddresses.clientId, clientId))),
    dependants: await count(db.select({ n: sql<number>`count(*)::int` }).from(dependants).where(and(eq(dependants.clientId, clientId), isNull(dependants.deletedAt)))),
    organisations: orgs?.n ?? 0,
    hasRecord: true,
  };
}

