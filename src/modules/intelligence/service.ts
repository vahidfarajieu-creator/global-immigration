import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import {
  authorities,
  countries,
  eligibilityRules,
  governmentFees,
  immigrationRoutes,
  routeRequirements,
  routeReviews,
  routeSources,
  routeVersions,
  users,
} from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { LOCALE_CODES } from "@/i18n/locales";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";
import { isOfficialDomain } from "./official-domains";
import { ROUTE_SECTIONS, type RouteContent } from "./route-content";

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export class IntelligenceError extends Error {
  constructor(
    public readonly code:
      | "not_found"
      | "invalid_state"
      | "self_verification"
      | "no_verified_source"
      | "unverified_sources"
      | "fee_without_source"
      | "country_not_verified"
      | "duplicate",
  ) {
    super(code);
  }
}

const localeEnum = z.enum(LOCALE_CODES as [string, ...string[]]);
const httpsUrl = z.url().refine((u) => u.startsWith("https://"), "https_required").pipe(z.string().max(2000));
const localisedText = z.partialRecord(localeEnum, z.string().trim().max(500)).refine((o) => Object.values(o).some((v) => v), "at_least_one_language");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function countryByIso(db: DbLike, iso: string) {
  const [c] = await db.select().from(countries).where(eq(countries.isoCode, iso.toUpperCase())).limit(1);
  if (!c) throw new IntelligenceError("not_found");
  return c;
}

// ---------------------------------------------------------------- countries

export const countryProfileInput = z.object({
  iso: z.string().length(2),
  locale: localeEnum,
  summary: z.string().trim().max(4000),
  assignedReviewerId: z.uuid().nullable().optional(),
});

export async function updateCountryProfile(db: DbLike, actor: Actor, input: z.input<typeof countryProfileInput>) {
  assertCan(actor.roles, "country:manage");
  const d = countryProfileInput.parse(input);
  const c = await countryByIso(db, d.iso);
  const profile = { ...((c.profile as Record<string, unknown>) ?? {}), [d.locale]: { summary: d.summary } };
  const patch: Partial<typeof countries.$inferInsert> = { profile };
  if (d.assignedReviewerId !== undefined) patch.assignedReviewerId = d.assignedReviewerId;
  // Any edit to a verified profile sends it back to review.
  if (c.verificationStatus === "verified") patch.verificationStatus = "in_review";
  await db.update(countries).set(patch).where(eq(countries.id, c.id));
  await writeAudit(db, { actorId: actor.userId, action: "country.profile.update", entityType: "country", entityId: c.id, before: c.profile, after: profile });
}

export async function setCountryVerification(db: DbLike, actor: Actor, iso: string, status: "in_review" | "verified" | "outdated" | "rejected", now = new Date()) {
  assertCan(actor.roles, "route:verify");
  const c = await countryByIso(db, iso);
  const patch: Partial<typeof countries.$inferInsert> = { verificationStatus: status, lastReviewedAt: now };
  if (status !== "verified") patch.adviceEnabled = false; // advice can never stay on for an unverified country
  await db.update(countries).set(patch).where(eq(countries.id, c.id));
  await writeAudit(db, { actorId: actor.userId, action: "country.verification.set", entityType: "country", entityId: c.id, before: c.verificationStatus, after: status });
}

/** Compliance-only switch. Requires a verified country; professional coverage is added as a condition in Phase 7. */
export async function setAdviceEnabled(db: DbLike, actor: Actor, iso: string, enabled: boolean) {
  assertCan(actor.roles, "country:enable_advice");
  const c = await countryByIso(db, iso);
  if (enabled && c.verificationStatus !== "verified") throw new IntelligenceError("country_not_verified");
  await db.update(countries).set({ adviceEnabled: enabled, adviceEnabledBy: enabled ? actor.userId : null }).where(eq(countries.id, c.id));
  await writeAudit(db, { actorId: actor.userId, action: enabled ? "country.advice.enable" : "country.advice.disable", entityType: "country", entityId: c.id });
}

// ---------------------------------------------------------------- authorities

export const authorityInput = z.object({ iso: z.string().length(2), name: localisedText, officialUrl: httpsUrl });

export async function addAuthority(db: DbLike, actor: Actor, input: z.input<typeof authorityInput>) {
  assertCan(actor.roles, "source:manage");
  const d = authorityInput.parse(input);
  const c = await countryByIso(db, d.iso);
  const [row] = await db
    .insert(authorities)
    .values({ countryId: c.id, name: d.name, officialUrl: d.officialUrl, urlDomainVerified: isOfficialDomain(c.isoCode, d.officialUrl), verificationStatus: "unverified" })
    .returning();
  await writeAudit(db, { actorId: actor.userId, action: "authority.create", entityType: "authority", entityId: row!.id, after: d });
  return row!;
}

export async function verifyAuthority(db: DbLike, actor: Actor, authorityId: string, decision: "verified" | "rejected", now = new Date()) {
  assertCan(actor.roles, "source:verify");
  const [a] = await db.select().from(authorities).where(eq(authorities.id, authorityId)).limit(1);
  if (!a) throw new IntelligenceError("not_found");
  await db.update(authorities).set({ verificationStatus: decision, lastReviewedAt: now }).where(eq(authorities.id, authorityId));
  await writeAudit(db, { actorId: actor.userId, action: `authority.${decision}`, entityType: "authority", entityId: authorityId });
}

// ---------------------------------------------------------------- routes & versions

export const ROUTE_CATEGORIES = ["work", "study", "family", "business_investment", "visitor", "humanitarian", "permanent_residence", "citizenship", "other"] as const;

export const routeInput = z.object({
  iso: z.string().length(2),
  slug: z.string().min(2).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.enum(ROUTE_CATEGORIES),
  officialName: z.string().trim().min(2).max(300),
  authorityId: z.uuid().optional().or(z.literal("")),
});

/** Creates the route and its first (empty) draft version. */
export async function createRoute(db: DbLike, actor: Actor, input: z.input<typeof routeInput>) {
  assertCan(actor.roles, "route:draft");
  const d = routeInput.parse(input);
  const c = await countryByIso(db, d.iso);
  const dup = await db.select({ id: immigrationRoutes.id }).from(immigrationRoutes).where(and(eq(immigrationRoutes.countryId, c.id), eq(immigrationRoutes.slug, d.slug)));
  if (dup.length) throw new IntelligenceError("duplicate");
  const [route] = await db
    .insert(immigrationRoutes)
    .values({ countryId: c.id, slug: d.slug, category: d.category, officialName: d.officialName, authorityId: d.authorityId || null })
    .returning();
  const [version] = await db.insert(routeVersions).values({ routeId: route!.id, versionNumber: 1, status: "draft", createdBy: actor.userId }).returning();
  await writeAudit(db, { actorId: actor.userId, action: "route.create", entityType: "immigration_route", entityId: route!.id, after: d });
  return { route: route!, version: version! };
}

async function loadVersion(db: DbLike, versionId: string) {
  const [v] = await db.select().from(routeVersions).where(eq(routeVersions.id, versionId)).limit(1);
  if (!v) throw new IntelligenceError("not_found");
  return v;
}

async function requireDraft(db: DbLike, versionId: string) {
  const v = await loadVersion(db, versionId);
  if (v.status !== "draft") throw new IntelligenceError("invalid_state");
  return v;
}

export const versionContentInput = z.object({
  versionId: z.uuid(),
  locale: localeEnum,
  sections: z.partialRecord(z.enum(ROUTE_SECTIONS), z.string().max(20_000)),
  effectiveFrom: isoDate.optional().or(z.literal("")),
  effectiveTo: isoDate.optional().or(z.literal("")),
  changeSummary: z.string().trim().max(2000).optional(),
});

export async function saveVersionContent(db: DbLike, actor: Actor, input: z.input<typeof versionContentInput>) {
  assertCan(actor.roles, "route:draft");
  const d = versionContentInput.parse(input);
  const v = await requireDraft(db, d.versionId);
  const content = { ...((v.content as RouteContent) ?? {}), [d.locale]: d.sections };
  await db
    .update(routeVersions)
    .set({
      content,
      effectiveFrom: d.effectiveFrom || null,
      effectiveTo: d.effectiveTo || null,
      changeSummary: d.changeSummary ?? v.changeSummary,
    })
    .where(eq(routeVersions.id, v.id));
  await writeAudit(db, { actorId: actor.userId, action: "route_version.content.save", entityType: "route_version", entityId: v.id, after: { locale: d.locale } });
}

export const sourceInput = z.object({
  versionId: z.uuid(),
  type: z.enum(["legislation", "government_guidance", "government_fee_table", "official_form", "other_official"]),
  title: z.string().trim().min(2).max(300),
  url: httpsUrl,
  publisher: z.string().trim().min(2).max(300),
});

export async function addSource(db: DbLike, actor: Actor, input: z.input<typeof sourceInput>, now = new Date()) {
  assertCan(actor.roles, "source:manage");
  const d = sourceInput.parse(input);
  const v = await requireDraft(db, d.versionId);
  const [route] = await db.select().from(immigrationRoutes).where(eq(immigrationRoutes.id, v.routeId));
  const [row] = await db
    .insert(routeSources)
    .values({ countryId: route!.countryId, routeVersionId: v.id, type: d.type, title: d.title, url: d.url, publisher: d.publisher, retrievedAt: now })
    .returning();
  await writeAudit(db, { actorId: actor.userId, action: "route_source.create", entityType: "route_source", entityId: row!.id, after: d });
  return row!;
}

/** Human verification of one source. The verifier confirms the page is official and supports what the version says. */
export async function verifySource(db: DbLike, actor: Actor, sourceId: string, decision: "verified" | "rejected", now = new Date()) {
  assertCan(actor.roles, "source:verify");
  const [s] = await db.select().from(routeSources).where(eq(routeSources.id, sourceId)).limit(1);
  if (!s) throw new IntelligenceError("not_found");
  await db
    .update(routeSources)
    .set({ verificationStatus: decision, verifiedAt: now, verifiedBy: actor.userId, lastCheckedAt: now })
    .where(eq(routeSources.id, sourceId));
  await writeAudit(db, { actorId: actor.userId, action: `route_source.${decision}`, entityType: "route_source", entityId: sourceId });
}

export const requirementInput = z.object({
  versionId: z.uuid(),
  type: z.enum(["eligibility", "document", "financial", "language", "health", "character", "other"]),
  code: z.string().min(2).max(80).regex(/^[a-z0-9_]+$/),
  description: localisedText,
  isMandatory: z.boolean().default(true),
  sourceId: z.uuid().optional().or(z.literal("")),
});

export async function addRequirement(db: DbLike, actor: Actor, input: z.input<typeof requirementInput>) {
  assertCan(actor.roles, "route:draft");
  const d = requirementInput.parse(input);
  await requireDraft(db, d.versionId);
  const [row] = await db
    .insert(routeRequirements)
    .values({ routeVersionId: d.versionId, type: d.type, code: d.code, description: d.description, isMandatory: d.isMandatory, sourceId: d.sourceId || null })
    .returning();
  await writeAudit(db, { actorId: actor.userId, action: "route_requirement.create", entityType: "route_requirement", entityId: row!.id });
  return row!;
}

export const feeInput = z.object({
  versionId: z.uuid(),
  label: localisedText,
  amount: z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  appliesTo: z.string().min(2).max(60).default("main_applicant"),
  effectiveFrom: isoDate,
  effectiveTo: isoDate.optional().or(z.literal("")),
  sourceId: z.uuid(),
});

export async function addFee(db: DbLike, actor: Actor, input: z.input<typeof feeInput>) {
  assertCan(actor.roles, "route:draft");
  const d = feeInput.parse(input);
  await requireDraft(db, d.versionId);
  const [src] = await db.select().from(routeSources).where(and(eq(routeSources.id, d.sourceId), eq(routeSources.routeVersionId, d.versionId)));
  if (!src) throw new IntelligenceError("fee_without_source");
  const [row] = await db
    .insert(governmentFees)
    .values({ routeVersionId: d.versionId, label: d.label, amount: d.amount, currency: d.currency, appliesTo: d.appliesTo, effectiveFrom: d.effectiveFrom, effectiveTo: d.effectiveTo || null, sourceId: d.sourceId })
    .returning();
  await writeAudit(db, { actorId: actor.userId, action: "government_fee.create", entityType: "government_fee", entityId: row!.id });
  return row!;
}

export async function removeDraftItem(db: DbLike, actor: Actor, kind: "requirement" | "fee" | "source", id: string) {
  assertCan(actor.roles, kind === "source" ? "source:manage" : "route:draft");
  const table = kind === "requirement" ? routeRequirements : kind === "fee" ? governmentFees : routeSources;
  const [row] = await db.select({ versionId: table.routeVersionId }).from(table).where(eq(table.id, id));
  if (!row?.versionId) throw new IntelligenceError("not_found");
  await requireDraft(db, row.versionId);
  await db.delete(table).where(eq(table.id, id));
  await writeAudit(db, { actorId: actor.userId, action: `${kind}.delete`, entityType: kind, entityId: id });
}

export async function submitVersion(db: DbLike, actor: Actor, versionId: string) {
  assertCan(actor.roles, "route:draft");
  const v = await requireDraft(db, versionId);
  const srcs = await db.select().from(routeSources).where(eq(routeSources.routeVersionId, v.id));
  if (srcs.length === 0) throw new IntelligenceError("no_verified_source");
  await db.update(routeVersions).set({ status: "in_review", verificationStatus: "in_review" }).where(eq(routeVersions.id, v.id));
  await writeAudit(db, { actorId: actor.userId, action: "route_version.submit", entityType: "route_version", entityId: v.id });
}

export async function rejectVersion(db: DbLike, actor: Actor, versionId: string, notes: string) {
  assertCan(actor.roles, "route:verify");
  const v = await loadVersion(db, versionId);
  if (v.status !== "in_review") throw new IntelligenceError("invalid_state");
  await db.update(routeVersions).set({ status: "draft", verificationStatus: "unverified" }).where(eq(routeVersions.id, v.id));
  await db.insert(routeReviews).values({ routeVersionId: v.id, reviewerId: actor.userId, decision: "rejected", notes: notes.slice(0, 4000) });
  await writeAudit(db, { actorId: actor.userId, action: "route_version.reject", entityType: "route_version", entityId: v.id, after: { notes } });
}

/**
 * Verifies and publishes a version in one step. Rules (also enforced in the database):
 * the verifier is not the author, every source is verified, and every fee cites a verified source.
 * The previous published version becomes `superseded` and stays readable for traceability.
 */
export async function verifyAndPublish(db: DbLike, actor: Actor, versionId: string, notes = "", now = new Date()) {
  assertCan(actor.roles, "route:verify");
  assertCan(actor.roles, "route:publish");
  const v = await loadVersion(db, versionId);
  if (v.status !== "in_review") throw new IntelligenceError("invalid_state");
  if (v.createdBy === actor.userId) throw new IntelligenceError("self_verification");
  const srcs = await db.select().from(routeSources).where(eq(routeSources.routeVersionId, v.id));
  if (!srcs.some((s) => s.verificationStatus === "verified")) throw new IntelligenceError("no_verified_source");
  if (srcs.some((s) => s.verificationStatus !== "verified")) throw new IntelligenceError("unverified_sources");

  const today = now.toISOString().slice(0, 10);
  const previous = await db
    .select()
    .from(routeVersions)
    .where(and(eq(routeVersions.routeId, v.routeId), eq(routeVersions.status, "published"), ne(routeVersions.id, v.id)));
  for (const p of previous) {
    await db.update(routeVersions).set({ status: "superseded", effectiveTo: p.effectiveTo ?? today }).where(eq(routeVersions.id, p.id));
  }
  await db
    .update(routeVersions)
    .set({ status: "published", verificationStatus: "verified", verifiedBy: actor.userId, verifiedAt: now, publishedAt: now, effectiveFrom: v.effectiveFrom ?? today })
    .where(eq(routeVersions.id, v.id));
  await db.update(immigrationRoutes).set({ currentVersionId: v.id, assignedReviewerId: actor.userId }).where(eq(immigrationRoutes.id, v.routeId));
  await db.insert(routeReviews).values({ routeVersionId: v.id, reviewerId: actor.userId, decision: "verified", notes: notes.slice(0, 4000) || null });
  await writeAudit(db, {
    actorId: actor.userId,
    action: "route_version.publish",
    entityType: "route_version",
    entityId: v.id,
    after: { supersedes: previous.map((p) => p.id) },
  });
}

/** Starts a new draft from the newest version, copying content, sources, requirements and fees. */
export async function createNextVersion(db: DbLike, actor: Actor, routeId: string) {
  assertCan(actor.roles, "route:draft");
  const [latest] = await db.select().from(routeVersions).where(eq(routeVersions.routeId, routeId)).orderBy(desc(routeVersions.versionNumber)).limit(1);
  if (!latest) throw new IntelligenceError("not_found");
  if (latest.status === "draft" || latest.status === "in_review") throw new IntelligenceError("invalid_state");
  const [next] = await db
    .insert(routeVersions)
    .values({ routeId, versionNumber: latest.versionNumber + 1, status: "draft", createdBy: actor.userId, content: latest.content, effectiveFrom: null })
    .returning();
  const srcMap = new Map<string, string>();
  for (const s of await db.select().from(routeSources).where(eq(routeSources.routeVersionId, latest.id))) {
    const [copy] = await db
      .insert(routeSources)
      .values({ countryId: s.countryId, routeVersionId: next!.id, type: s.type, title: s.title, url: s.url, publisher: s.publisher, retrievedAt: s.retrievedAt, contentSha256: s.contentSha256 })
      .returning();
    srcMap.set(s.id, copy!.id); // copies start unverified: the new version must be re-verified as a whole
  }
  for (const r of await db.select().from(routeRequirements).where(eq(routeRequirements.routeVersionId, latest.id))) {
    await db.insert(routeRequirements).values({ routeVersionId: next!.id, type: r.type, code: r.code, description: r.description, isMandatory: r.isMandatory, sourceId: r.sourceId ? srcMap.get(r.sourceId) ?? null : null, sortOrder: r.sortOrder });
  }
  for (const f of await db.select().from(governmentFees).where(eq(governmentFees.routeVersionId, latest.id))) {
    await db.insert(governmentFees).values({ routeVersionId: next!.id, label: f.label, amount: f.amount, currency: f.currency, appliesTo: f.appliesTo, effectiveFrom: f.effectiveFrom, effectiveTo: f.effectiveTo, sourceId: srcMap.get(f.sourceId)! });
  }
  for (const r of await db.select().from(eligibilityRules).where(eq(eligibilityRules.routeVersionId, latest.id))) {
    await db.insert(eligibilityRules).values({ routeVersionId: next!.id, answerKey: r.answerKey, operator: r.operator, value: r.value, groupKey: r.groupKey, isBlocking: r.isBlocking, explanation: r.explanation });
  }
  await writeAudit(db, { actorId: actor.userId, action: "route_version.create", entityType: "route_version", entityId: next!.id, after: { from: latest.id } });
  return next!;
}

// ---------------------------------------------------------------- reads

export async function listCountriesForAdmin(db: DbLike) {
  const rows = await db
    .select({ c: countries, reviewerEmail: users.email })
    .from(countries)
    .leftJoin(users, eq(users.id, countries.assignedReviewerId))
    .orderBy(asc(countries.sortOrder));
  return rows;
}

export async function getCountryForAdmin(db: DbLike, iso: string) {
  const c = await countryByIso(db, iso);
  const [auths, routes] = await Promise.all([
    db.select().from(authorities).where(eq(authorities.countryId, c.id)).orderBy(asc(authorities.createdAt)),
    db.select().from(immigrationRoutes).where(eq(immigrationRoutes.countryId, c.id)).orderBy(asc(immigrationRoutes.slug)),
  ]);
  const versions = routes.length
    ? await db.select().from(routeVersions).where(inArray(routeVersions.routeId, routes.map((r) => r.id))).orderBy(desc(routeVersions.versionNumber))
    : [];
  return { country: c, authorities: auths, routes: routes.map((r) => ({ ...r, versions: versions.filter((v) => v.routeId === r.id) })) };
}

export async function getRouteForAdmin(db: DbLike, routeId: string) {
  const [route] = await db.select().from(immigrationRoutes).where(eq(immigrationRoutes.id, routeId)).limit(1);
  if (!route) throw new IntelligenceError("not_found");
  const [country] = await db.select().from(countries).where(eq(countries.id, route.countryId));
  const versions = await db.select().from(routeVersions).where(eq(routeVersions.routeId, routeId)).orderBy(desc(routeVersions.versionNumber));
  return { route, country: country!, versions };
}

export async function getVersionDetail(db: DbLike, versionId: string) {
  const v = await loadVersion(db, versionId);
  const [sources, requirements, fees, reviews] = await Promise.all([
    db.select().from(routeSources).where(eq(routeSources.routeVersionId, v.id)).orderBy(asc(routeSources.createdAt)),
    db.select().from(routeRequirements).where(eq(routeRequirements.routeVersionId, v.id)).orderBy(asc(routeRequirements.sortOrder), asc(routeRequirements.createdAt)),
    db.select().from(governmentFees).where(eq(governmentFees.routeVersionId, v.id)).orderBy(asc(governmentFees.createdAt)),
    db.select().from(routeReviews).where(eq(routeReviews.routeVersionId, v.id)).orderBy(desc(routeReviews.reviewedAt)),
  ]);
  return { version: v, sources, requirements, fees, reviews };
}

/** Public read: the CURRENT published version of a route, or null. Never returns drafts. */
export async function getPublishedRoute(db: DbLike, iso: string, slug: string) {
  const [row] = await db
    .select({ route: immigrationRoutes, country: countries, version: routeVersions })
    .from(immigrationRoutes)
    .innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .where(and(eq(countries.isoCode, iso.toUpperCase()), eq(immigrationRoutes.slug, slug), eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published")))
    .limit(1);
  if (!row) return null;
  const detail = await getVersionDetail(db, row.version.id);
  const authority = row.route.authorityId
    ? (await db.select().from(authorities).where(and(eq(authorities.id, row.route.authorityId), eq(authorities.verificationStatus, "verified"))))[0] ?? null
    : null;
  return { ...row, ...detail, authority };
}
