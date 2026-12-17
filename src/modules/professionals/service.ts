import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  caseAssignments, countries, documents, documentVersions, professionalJurisdictions, professionalLanguages, professionals,
  profiles, qualifications, registrations, roles, userRoles, users, verificationChecks,
} from "@/db/schema";
import { isIsoCountry } from "@/lib/geo/countries";
import { can, ForbiddenError } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import { type FileDeps, uploadProfessionalEvidence } from "@/modules/documents/service";
import type { DbLike } from "@/modules/identity/types";

/**
 * Professional directory and verification. A professional fills in their profile and uploads evidence; a compliance
 * reviewer checks identity and licence by hand and approves the countries they may act in. Only then are they listed
 * publicly and can be assigned to cases. Database triggers enforce the same rules (see drizzle/0009).
 */
export class ProfessionalError extends Error {
  constructor(public code: "not_found" | "already_registered" | "incomplete" | "invalid_state" | "duplicate" | "self_review" | "verification_incomplete" | "notes_required") {
    super(code);
  }
}

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export const SPECIALISMS = ["work", "study", "family", "business_investment", "visitor", "permanent_residence", "citizenship", "humanitarian", "appeals", "employer_compliance"] as const;
export const LANGUAGES = ["fa", "en", "ar", "fr", "es", "de", "pt", "tr", "ru", "zh"] as const;
export const PROFICIENCY = ["native", "fluent", "professional"] as const;
export const CHECK_TYPES = ["identity", "regulatory_registration", "qualification", "insurance"] as const;
/** Checks that must be passed before a professional can be verified (also enforced in the database). */
export const MANDATORY_CHECKS = ["identity", "regulatory_registration"] as const;

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).transform((v) => v || null);
const iso = z.string().trim().toUpperCase().refine(isIsoCountry, "invalid_country");

async function mine(db: DbLike, userId: string) {
  const [p] = await db.select().from(professionals).where(and(eq(professionals.userId, userId), isNull(professionals.deletedAt)));
  if (!p) throw new ProfessionalError("not_found");
  return p;
}
function editable(p: { status: string }) {
  // While compliance is reviewing, the evidence must not change under them.
  if (p.status === "under_verification") throw new ProfessionalError("invalid_state");
}

// ---------- The professional's side ----------

export async function myProfessionalId(db: DbLike, userId: string) {
  const [p] = await db.select({ id: professionals.id }).from(professionals).where(and(eq(professionals.userId, userId), isNull(professionals.deletedAt)));
  return p?.id ?? null;
}

export async function register(db: DbLike, userId: string) {
  if (await myProfessionalId(db, userId)) throw new ProfessionalError("already_registered");
  const slug = `p-${randomBytes(5).toString("hex")}`;
  const [p] = await db.insert(professionals).values({ userId, slug }).returning({ id: professionals.id });
  await writeAudit(db, { actorId: userId, action: "professional.register", entityType: "professional", entityId: p!.id });
  return p!.id;
}

export const profileInput = z.object({
  bioFa: optionalText(3000),
  bioEn: optionalText(3000),
  specialisms: z.array(z.enum(SPECIALISMS)).max(SPECIALISMS.length).default([]),
});
export async function updateProfile(db: DbLike, userId: string, input: z.input<typeof profileInput>) {
  const d = profileInput.parse(input);
  const p = await mine(db, userId);
  await db.update(professionals).set({ bio: { fa: d.bioFa ?? "", en: d.bioEn ?? "" }, specialisms: d.specialisms }).where(eq(professionals.id, p.id));
  await writeAudit(db, { actorId: userId, action: "professional.profile.update", entityType: "professional", entityId: p.id });
}

export const qualificationInput = z.object({
  title: z.string().trim().min(2).max(300), institution: z.string().trim().min(2).max(300),
  countryCode: iso.optional().or(z.literal("")).transform((v) => v || null), awardedOn: optionalDate,
});
export async function addQualification(db: DbLike, userId: string, input: z.input<typeof qualificationInput>) {
  const d = qualificationInput.parse(input);
  const p = await mine(db, userId);
  editable(p);
  await db.insert(qualifications).values({ professionalId: p.id, ...d });
}

export const registrationInput = z.object({
  regulatorName: z.string().trim().min(2).max(300),
  registrationNumber: z.string().trim().min(2).max(120),
  countryCode: iso,
  publicRegisterUrl: z.url({ protocol: /^https$/ }).max(500).optional().or(z.literal("")).transform((v) => v || null),
  validTo: optionalDate,
});
export async function addRegistration(db: DbLike, userId: string, input: z.input<typeof registrationInput>) {
  const d = registrationInput.parse(input);
  const p = await mine(db, userId);
  editable(p);
  try {
    await db.insert(registrations).values({ professionalId: p.id, ...d });
  } catch (e) {
    if (/registrations_uq/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) throw new ProfessionalError("duplicate");
    throw e;
  }
}

export async function addLanguage(db: DbLike, userId: string, languageCode: string, proficiency: string) {
  const l = z.enum(LANGUAGES).parse(languageCode);
  const f = z.enum(PROFICIENCY).parse(proficiency);
  const p = await mine(db, userId);
  await db.insert(professionalLanguages).values({ professionalId: p.id, languageCode: l, proficiency: f }).onConflictDoUpdate({ target: [professionalLanguages.professionalId, professionalLanguages.languageCode], set: { proficiency: f } });
}

/** Asks to act for a destination country. Only a compliance reviewer can approve it. */
export async function requestCountry(db: DbLike, userId: string, countryIso: string, registrationId?: string | null) {
  const p = await mine(db, userId);
  editable(p);
  const [c] = await db.select({ id: countries.id }).from(countries).where(eq(countries.isoCode, z.string().trim().toUpperCase().length(2).parse(countryIso)));
  if (!c) throw new ProfessionalError("not_found");
  if (registrationId) {
    const [r] = await db.select({ id: registrations.id }).from(registrations).where(and(eq(registrations.id, registrationId), eq(registrations.professionalId, p.id)));
    if (!r) throw new ProfessionalError("not_found");
  }
  const [dup] = await db.select({ id: professionalJurisdictions.id }).from(professionalJurisdictions).where(and(eq(professionalJurisdictions.professionalId, p.id), eq(professionalJurisdictions.countryId, c.id)));
  if (dup) throw new ProfessionalError("duplicate");
  await db.insert(professionalJurisdictions).values({ professionalId: p.id, countryId: c.id, registrationId: registrationId || null });
}

const REMOVABLE = { qualification: qualifications, registration: registrations, language: professionalLanguages, country: professionalJurisdictions } as const;
export async function removeItem(db: DbLike, userId: string, kind: keyof typeof REMOVABLE, id: string) {
  const p = await mine(db, userId);
  editable(p);
  const t = REMOVABLE[kind];
  const r = await db.delete(t).where(and(eq(t.id, id), eq(t.professionalId, p.id))).returning({ id: t.id });
  if (!r.length) throw new ProfessionalError("not_found");
}

/** Uploads evidence for one check type and (re)opens that check as pending. */
export async function submitEvidence(db: DbLike, actor: Actor, deps: FileDeps, type: (typeof CHECK_TYPES)[number], file: { name: string; data: Buffer }) {
  const t = z.enum(CHECK_TYPES).parse(type);
  const p = await mine(db, actor.userId);
  editable(p);
  const [check] = await db.select().from(verificationChecks).where(and(eq(verificationChecks.professionalId, p.id), eq(verificationChecks.type, t), eq(verificationChecks.result, "pending")));
  const docId = await uploadProfessionalEvidence(db, actor, deps, p.id, { title: `evidence:${t}`, documentType: t === "identity" ? "passport" : t === "qualification" ? "education_certificate" : "other", documentId: check?.evidenceDocumentId ?? null }, file);
  if (check) await db.update(verificationChecks).set({ evidenceDocumentId: docId }).where(eq(verificationChecks.id, check.id));
  else await db.insert(verificationChecks).values({ professionalId: p.id, type: t, evidenceDocumentId: docId });
  return docId;
}

/** What is still missing before the profile can be sent for verification. */
export function missingForSubmission(v: Awaited<ReturnType<typeof getMyProfile>>): string[] {
  if (!v) return ["profile"];
  const out: string[] = [];
  const bio = (v.professional.bio ?? {}) as { fa?: string; en?: string };
  if (!bio.fa && !bio.en) out.push("bio");
  if (!v.name) out.push("name");
  if (!v.registrations.length) out.push("registration");
  if (!v.countries.length) out.push("country");
  for (const t of MANDATORY_CHECKS) if (!v.checks.some((c) => c.type === t && (c.result === "pending" || c.result === "passed") && c.evidenceDocumentId)) out.push(`evidence_${t}`);
  return out;
}

export async function submitForVerification(db: DbLike, userId: string) {
  const v = await getMyProfile(db, userId);
  if (!v) throw new ProfessionalError("not_found");
  if (!["registered", "rejected"].includes(v.professional.status)) throw new ProfessionalError("invalid_state");
  if (missingForSubmission(v).length) throw new ProfessionalError("incomplete");
  await db.update(professionals).set({ status: "under_verification" }).where(eq(professionals.id, v.professional.id));
  await writeAudit(db, { actorId: userId, action: "professional.submit", entityType: "professional", entityId: v.professional.id });
}

async function details(db: DbLike, professionalId: string) {
  const [quals, regs, langs, juris, checks, evidence] = await Promise.all([
    db.select().from(qualifications).where(eq(qualifications.professionalId, professionalId)).orderBy(asc(qualifications.createdAt)),
    db.select().from(registrations).where(eq(registrations.professionalId, professionalId)).orderBy(asc(registrations.createdAt)),
    db.select().from(professionalLanguages).where(eq(professionalLanguages.professionalId, professionalId)),
    db.select({ id: professionalJurisdictions.id, countryIso: countries.isoCode, registrationId: professionalJurisdictions.registrationId, verifiedAt: professionalJurisdictions.verifiedAt, validTo: professionalJurisdictions.validTo })
      .from(professionalJurisdictions).innerJoin(countries, eq(countries.id, professionalJurisdictions.countryId)).where(eq(professionalJurisdictions.professionalId, professionalId)).orderBy(asc(countries.isoCode)),
    db.select().from(verificationChecks).where(eq(verificationChecks.professionalId, professionalId)).orderBy(desc(verificationChecks.createdAt)),
    db.select({ id: documents.id, title: documents.title, status: documents.status, filename: documentVersions.originalFilename, sizeBytes: documentVersions.sizeBytes, scanStatus: documentVersions.scanStatus, versionNumber: documentVersions.versionNumber })
      .from(documents).leftJoin(documentVersions, eq(documentVersions.id, documents.currentVersionId)).where(and(eq(documents.ownerProfessionalId, professionalId), isNull(documents.deletedAt))),
  ]);
  return { qualifications: quals, registrations: regs, languages: langs, countries: juris, checks, evidence };
}

function nameOf(p: { displayName: string | null; givenName: string | null; familyName: string | null } | undefined) {
  if (!p) return null;
  return p.displayName || [p.givenName, p.familyName].filter(Boolean).join(" ") || null;
}

export async function getMyProfile(db: DbLike, userId: string) {
  const [p] = await db.select().from(professionals).where(and(eq(professionals.userId, userId), isNull(professionals.deletedAt)));
  if (!p) return null;
  const [pr] = await db.select({ displayName: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName }).from(profiles).where(eq(profiles.userId, userId));
  return { professional: p, name: nameOf(pr), ...(await details(db, p.id)) };
}

// ---------- Compliance review ----------

const canVerify = (a: Actor) => can(a.roles, "professional:verify");
function requireVerify(a: Actor) {
  if (!canVerify(a)) throw new ForbiddenError("professional:verify");
}

export async function listForReview(db: DbLike, actor: Actor, status: "under_verification" | "verified" | "rejected" | "suspended" | "registered" | "all" = "under_verification") {
  requireVerify(actor);
  return db
    .select({ id: professionals.id, status: professionals.status, isPublished: professionals.isPublished, updatedAt: professionals.updatedAt, email: users.email, displayName: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName })
    .from(professionals)
    .innerJoin(users, eq(users.id, professionals.userId))
    .leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(and(isNull(professionals.deletedAt), status === "all" ? undefined : eq(professionals.status, status)))
    .orderBy(asc(professionals.updatedAt))
    .then((rows) => rows.map((r) => ({ ...r, name: nameOf(r) })));
}

export async function getForReview(db: DbLike, actor: Actor, professionalId: string) {
  requireVerify(actor);
  const [p] = await db.select().from(professionals).where(and(eq(professionals.id, professionalId), isNull(professionals.deletedAt)));
  if (!p) throw new ProfessionalError("not_found");
  const [u] = await db.select({ email: users.email, displayName: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(users.id, p.userId));
  return { professional: p, email: u?.email ?? "", name: nameOf(u), isSelf: p.userId === actor.userId, ...(await details(db, p.id)) };
}

async function notSelf(db: DbLike, actor: Actor, professionalId: string) {
  const [p] = await db.select({ userId: professionals.userId, status: professionals.status }).from(professionals).where(eq(professionals.id, professionalId));
  if (!p) throw new ProfessionalError("not_found");
  if (p.userId === actor.userId) throw new ProfessionalError("self_review");
  return p;
}

export const checkDecisionInput = z.object({
  result: z.enum(["passed", "failed"]),
  notes: optionalText(2000),
  expiresAt: optionalDate,
});
/** Records the reviewer's result for one check. A failed check needs a note explaining why. */
export async function decideCheck(db: DbLike, actor: Actor, checkId: string, input: z.input<typeof checkDecisionInput>) {
  requireVerify(actor);
  const d = checkDecisionInput.parse(input);
  if (d.result === "failed" && !d.notes) throw new ProfessionalError("notes_required");
  const [c] = await db.select({ professionalId: verificationChecks.professionalId, evidence: verificationChecks.evidenceDocumentId }).from(verificationChecks).where(eq(verificationChecks.id, checkId));
  if (!c?.professionalId) throw new ProfessionalError("not_found");
  await notSelf(db, actor, c.professionalId);
  await db.update(verificationChecks).set({ result: d.result, notes: d.notes, expiresAt: d.expiresAt ? new Date(`${d.expiresAt}T23:59:59Z`) : null }).where(eq(verificationChecks.id, checkId));
  if (c.evidence) await db.update(documents).set({ status: d.result === "passed" ? "accepted" : "rejected" }).where(eq(documents.id, c.evidence));
  await writeAudit(db, { actorId: actor.userId, action: "professional.check", entityType: "professional", entityId: c.professionalId, after: { checkId, result: d.result } });
}

/** Approves (or withdraws approval for) one destination country. Approval needs the licence that covers it. */
export async function decideCountry(db: DbLike, actor: Actor, jurisdictionId: string, approve: boolean, validTo?: string) {
  requireVerify(actor);
  const [j] = await db.select({ professionalId: professionalJurisdictions.professionalId }).from(professionalJurisdictions).where(eq(professionalJurisdictions.id, jurisdictionId));
  if (!j) throw new ProfessionalError("not_found");
  await notSelf(db, actor, j.professionalId);
  const v = optionalDate.parse(validTo ?? "");
  if (approve) await db.update(professionalJurisdictions).set({ verifiedAt: new Date(), validTo: v }).where(eq(professionalJurisdictions.id, jurisdictionId));
  else await db.update(professionalJurisdictions).set({ verifiedAt: null, verifiedBy: null }).where(eq(professionalJurisdictions.id, jurisdictionId));
  await writeAudit(db, { actorId: actor.userId, action: approve ? "professional.country.approve" : "professional.country.withdraw", entityType: "professional", entityId: j.professionalId, after: { jurisdictionId, validTo: v } });
}

async function setProfessionalRole(db: DbLike, userId: string, on: boolean) {
  const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "immigration_professional"));
  if (!r) return;
  if (on) await db.insert(userRoles).values({ userId, roleId: r.id }).onConflictDoNothing();
  else await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, r.id)));
}

/**
 * The overall decision. Verifying needs the mandatory checks passed (the database refuses otherwise) and grants the
 * professional role. Rejecting or suspending removes the role, unpublishes the profile and ends case assignments.
 */
export async function decide(db: DbLike, actor: Actor, professionalId: string, decision: "verified" | "rejected" | "suspended", notes?: string) {
  requireVerify(actor);
  const p = await notSelf(db, actor, professionalId);
  const note = notes?.trim().slice(0, 2000) || null;
  if (decision !== "verified" && !note) throw new ProfessionalError("notes_required");
  if (decision === "verified" && !["under_verification", "suspended"].includes(p.status)) throw new ProfessionalError("invalid_state");
  if (decision === "rejected" && p.status !== "under_verification") throw new ProfessionalError("invalid_state");
  if (decision === "suspended" && p.status !== "verified") throw new ProfessionalError("invalid_state");
  try {
    await db.update(professionals).set({ status: decision }).where(eq(professionals.id, professionalId));
  } catch (e) {
    if (/verification_incomplete/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) throw new ProfessionalError("verification_incomplete");
    throw e;
  }
  await setProfessionalRole(db, p.userId, decision === "verified");
  if (decision !== "verified") {
    await db.update(caseAssignments).set({ endedAt: new Date() }).where(and(eq(caseAssignments.userId, p.userId), isNull(caseAssignments.endedAt)));
  }
  await writeAudit(db, { actorId: actor.userId, action: `professional.${decision}`, entityType: "professional", entityId: professionalId, after: { notes: note } });
}

export async function setPublished(db: DbLike, actor: Actor, professionalId: string, published: boolean) {
  if (!can(actor.roles, "professional:publish")) throw new ForbiddenError("professional:publish");
  const p = await notSelf(db, actor, professionalId);
  if (published && p.status !== "verified") throw new ProfessionalError("invalid_state");
  await db.update(professionals).set({ isPublished: published }).where(eq(professionals.id, professionalId));
  await writeAudit(db, { actorId: actor.userId, action: published ? "professional.publish" : "professional.unpublish", entityType: "professional", entityId: professionalId });
}

// ---------- Public directory ----------

/** Published, verified professionals only (row-level security enforces this for anonymous visitors too). */
export async function listDirectory(db: DbLike, filter: { country?: string; language?: string; specialism?: string } = {}) {
  const where = [eq(professionals.isPublished, true), eq(professionals.status, "verified"), isNull(professionals.deletedAt)];
  if (filter.country) where.push(sql`EXISTS (SELECT 1 FROM professional_jurisdictions j JOIN countries c ON c.id = j.country_id WHERE j.professional_id = ${professionals.id} AND j.verified_at IS NOT NULL AND (j.valid_to IS NULL OR j.valid_to >= current_date) AND c.iso_code = ${filter.country.toUpperCase()})`);
  if (filter.language) where.push(sql`EXISTS (SELECT 1 FROM professional_languages l WHERE l.professional_id = ${professionals.id} AND l.language_code = ${filter.language})`);
  if (filter.specialism) where.push(sql`${professionals.specialisms} ? ${filter.specialism}`);
  const rows = await db
    .select({ id: professionals.id, slug: professionals.slug, bio: professionals.bio, specialisms: professionals.specialisms, verifiedAt: professionals.verifiedAt, displayName: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName })
    .from(professionals)
    .innerJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(and(...where))
    .orderBy(asc(profiles.familyName))
    .limit(200);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [langs, juris] = await Promise.all([
    db.select().from(professionalLanguages).where(inArray(professionalLanguages.professionalId, ids)),
    db.select({ professionalId: professionalJurisdictions.professionalId, iso: countries.isoCode }).from(professionalJurisdictions).innerJoin(countries, eq(countries.id, professionalJurisdictions.countryId))
      .where(and(inArray(professionalJurisdictions.professionalId, ids), sql`${professionalJurisdictions.verifiedAt} IS NOT NULL`, sql`(${professionalJurisdictions.validTo} IS NULL OR ${professionalJurisdictions.validTo} >= current_date)`)),
  ]);
  return rows.map((r) => ({
    ...r, name: nameOf(r) ?? "",
    languages: langs.filter((l) => l.professionalId === r.id).map((l) => l.languageCode),
    countries: juris.filter((j) => j.professionalId === r.id).map((j) => j.iso),
  }));
}

export async function getPublicProfile(db: DbLike, slug: string) {
  const [p] = await db
    .select({ id: professionals.id, slug: professionals.slug, bio: professionals.bio, specialisms: professionals.specialisms, verifiedAt: professionals.verifiedAt, displayName: profiles.displayName, givenName: profiles.givenName, familyName: profiles.familyName })
    .from(professionals)
    .innerJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(and(eq(professionals.slug, slug), eq(professionals.isPublished, true), eq(professionals.status, "verified"), isNull(professionals.deletedAt)));
  if (!p) return null;
  const d = await details(db, p.id);
  const verifiedRegs = new Set(d.countries.filter((c) => c.verifiedAt).map((c) => c.registrationId));
  return {
    ...p, name: nameOf(p) ?? "",
    qualifications: d.qualifications.map((q) => ({ title: q.title, institution: q.institution, countryCode: q.countryCode })),
    // Only licences compliance has checked are shown, with the regulator's public register link.
    registrations: d.registrations.filter((r) => verifiedRegs.has(r.id)).map((r) => ({ regulatorName: r.regulatorName, registrationNumber: r.registrationNumber, countryCode: r.countryCode, publicRegisterUrl: r.publicRegisterUrl })),
    languages: d.languages.map((l) => ({ code: l.languageCode, proficiency: l.proficiency })),
    countries: d.countries.filter((c) => c.verifiedAt && (!c.validTo || c.validTo >= new Date().toISOString().slice(0, 10))).map((c) => c.countryIso),
  };
}
