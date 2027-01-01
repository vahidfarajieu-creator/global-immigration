import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  assessmentAnswers, assessmentResults, assessments, clients, countries, eligibilityRules, immigrationRoutes, organisations, routeVersions,
} from "@/db/schema";
import { LOCALE_CODES } from "@/i18n/locales";
import { assertCan } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import { myRole } from "@/modules/employer/service";
import type { DbLike } from "@/modules/identity/types";
import { ENGINE_VERSION, evaluate, type Answer, type Operator, type Rule } from "./engine";
import { QUESTION_KEYS, questionByKey, parseAnswer } from "./questions";

export const DISCLAIMER_VERSION = "2027-01";
export interface Actor { userId: string; roles: readonly RoleKey[] }
export class EligibilityError extends Error {
  constructor(public code: "not_found" | "invalid_state" | "invalid_input" | "country_not_available") { super(code); }
}

// ---------- Rules (editors, on draft route versions only; triggers refuse changes to published versions) ----------

const localeEnum = z.enum(LOCALE_CODES as [string, ...string[]]);
const ruleInput = z.object({
  versionId: z.uuid(),
  answerKey: z.enum(QUESTION_KEYS as [string, ...string[]]),
  operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "in", "not_in", "exists", "between"]),
  /** Raw text from the form: one value, or a comma-separated list for in / not_in / between. */
  value: z.string().trim().max(500).default(""),
  groupKey: z.string().trim().min(1).max(60).regex(/^[a-z0-9_]+$/).default("default"),
  isBlocking: z.boolean().default(true),
  explanation: z.partialRecord(localeEnum, z.string().trim().max(500)).refine((o) => Object.values(o).some((v) => v), "at_least_one_language"),
});

/** Turns the editor's text into a typed rule value checked against the question's type. */
export function parseRuleValue(answerKey: string, operator: Operator, raw: string): unknown {
  const q = questionByKey(answerKey);
  if (!q) throw new EligibilityError("invalid_input");
  if (operator === "exists") return null;
  const one = (s: string) => {
    const v = parseAnswer(q, s.trim());
    if (v === undefined) throw new EligibilityError("invalid_input");
    return v;
  };
  if (operator === "in" || operator === "not_in" || operator === "between") {
    const parts = raw.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0 || (operator === "between" && parts.length !== 2)) throw new EligibilityError("invalid_input");
    return parts.map(one);
  }
  return one(raw);
}

async function draftVersion(db: DbLike, versionId: string) {
  const [v] = await db.select({ status: routeVersions.status }).from(routeVersions).where(eq(routeVersions.id, versionId));
  if (!v) throw new EligibilityError("not_found");
  if (v.status !== "draft") throw new EligibilityError("invalid_state");
}

export async function addRule(db: DbLike, actor: Actor, input: z.input<typeof ruleInput>) {
  assertCan(actor.roles, "route:draft");
  const d = ruleInput.parse(input);
  await draftVersion(db, d.versionId);
  const value = parseRuleValue(d.answerKey, d.operator, d.value);
  const id = randomUUID();
  await db.insert(eligibilityRules).values({ id, routeVersionId: d.versionId, answerKey: d.answerKey, operator: d.operator, value, groupKey: d.groupKey, isBlocking: d.isBlocking, explanation: d.explanation });
  await writeAudit(db, { actorId: actor.userId, action: "eligibility_rule.create", entityType: "eligibility_rule", entityId: id, after: { answerKey: d.answerKey, operator: d.operator, value } });
  return id;
}

export async function removeRule(db: DbLike, actor: Actor, ruleId: string) {
  assertCan(actor.roles, "route:draft");
  const [r] = await db.select({ versionId: eligibilityRules.routeVersionId }).from(eligibilityRules).where(eq(eligibilityRules.id, ruleId));
  if (!r) throw new EligibilityError("not_found");
  await draftVersion(db, r.versionId);
  await db.delete(eligibilityRules).where(eq(eligibilityRules.id, ruleId));
  await writeAudit(db, { actorId: actor.userId, action: "eligibility_rule.delete", entityType: "eligibility_rule", entityId: ruleId });
}

export async function listRules(db: DbLike, versionId: string) {
  return db.select().from(eligibilityRules).where(eq(eligibilityRules.routeVersionId, versionId)).orderBy(asc(eligibilityRules.groupKey), asc(eligibilityRules.createdAt));
}

// ---------- Assessments ----------

export const newAnonToken = () => randomBytes(24).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Countries where at least one published route has rules, i.e. where a check can say something. */
export async function checkableCountries(db: DbLike) {
  const rows = await db
    .selectDistinct({ iso: countries.isoCode })
    .from(immigrationRoutes)
    .innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .innerJoin(eligibilityRules, eq(eligibilityRules.routeVersionId, routeVersions.id))
    .where(and(eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published")));
  return rows.map((r) => r.iso).sort();
}

/** Questions that the published rules of a country actually use, in catalogue order. */
export async function questionsForCountry(db: DbLike, iso: string) {
  const rules = await publishedRules(db, iso);
  const used = new Set(rules.flatMap((r) => r.rules.map((x) => x.answerKey)));
  // The goal narrows the routes, so it is asked whenever there is more than one kind to choose from.
  if (new Set(rules.map((r) => r.category)).size > 1) used.add("objective");
  return QUESTION_KEYS.filter((k) => used.has(k));
}

async function publishedRules(db: DbLike, iso: string) {
  const routes = await db
    .select({ routeId: immigrationRoutes.id, slug: immigrationRoutes.slug, name: immigrationRoutes.officialName, category: immigrationRoutes.category, versionId: routeVersions.id, verifiedAt: routeVersions.verifiedAt, countryId: countries.id })
    .from(immigrationRoutes)
    .innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .where(and(eq(countries.isoCode, iso.toUpperCase()), eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published")));
  if (!routes.length) return [];
  const rules = await db.select().from(eligibilityRules).where(inArray(eligibilityRules.routeVersionId, routes.map((r) => r.versionId)));
  return routes
    .map((r) => ({ ...r, rules: rules.filter((x) => x.routeVersionId === r.versionId).map((x): Rule & { explanation: unknown } => ({ id: x.id, answerKey: x.answerKey, operator: x.operator as Operator, value: x.value, groupKey: x.groupKey, isBlocking: x.isBlocking, explanation: x.explanation })) }))
    .filter((r) => r.rules.length > 0);
}

const assessInput = z.object({
  iso: z.string().length(2), locale: localeEnum, answers: z.record(z.string(), z.unknown()),
  /** A check made by an employer's HR team; row-level security verifies the membership. */
  organisation: z.object({ id: z.uuid(), subjectLabel: z.string().trim().max(120) }).optional(),
});

/**
 * Runs a check: stores the answers and one result per route (pinned to the route version used, with the full
 * trace and disclaimer version). Signed-in clients own the assessment; visitors are tied to a cookie token.
 */
export async function runAssessment(db: DbLike, who: { userId: string | null; anonTokenHash: string | null }, input: z.input<typeof assessInput>) {
  const d = assessInput.parse(input);
  const all = await publishedRules(db, d.iso);
  const wanted = all.filter((r) => r.category === d.answers.objective);
  const routes = wanted.length ? wanted : all;
  if (!routes.length) throw new EligibilityError("country_not_available");
  const answers: Record<string, Answer> = {};
  for (const [k, raw] of Object.entries(d.answers)) {
    const q = questionByKey(k);
    const v = q ? parseAnswer(q, raw) : undefined;
    if (v !== undefined) answers[k] = v;
  }
  let clientId: string | null = null;
  if (who.userId && !d.organisation) clientId = (await db.select({ id: clients.id }).from(clients).where(eq(clients.userId, who.userId)))[0]?.id ?? null;
  if (d.organisation && !(who.userId && ["owner", "hr_admin", "hr_viewer"].includes((await myRole(db, who.userId, d.organisation.id)) ?? ""))) throw new EligibilityError("not_found");
  if (!clientId && !who.anonTokenHash && !d.organisation) throw new EligibilityError("invalid_input");
  const id = randomUUID();
  await db.insert(assessments).values({ id, clientId, anonymousTokenHash: clientId || d.organisation ? null : who.anonTokenHash, organisationId: d.organisation?.id, subjectLabel: d.organisation?.subjectLabel || null, destinationCountryId: routes[0]!.countryId, status: "completed", locale: d.locale, completedAt: new Date(), engineVersion: ENGINE_VERSION });
  const entries = Object.entries(answers);
  if (entries.length) await db.insert(assessmentAnswers).values(entries.map(([answerKey, value]) => ({ assessmentId: id, answerKey, value })));
  for (const r of routes) {
    const res = evaluate(r.rules, answers);
    await db.insert(assessmentResults).values({ assessmentId: id, routeId: r.routeId, routeVersionId: r.versionId, outcome: res.outcome, trace: res.trace, missingAnswerKeys: res.missing, routeVerifiedAt: r.verifiedAt, disclaimerVersion: DISCLAIMER_VERSION });
  }
  return id;
}

/** One assessment with its results, readable only by its owner (RLS: client, cookie token, or platform staff). */
export async function getAssessment(db: DbLike, id: string) {
  const [a] = await db.select({ id: assessments.id, locale: assessments.locale, completedAt: assessments.completedAt, iso: countries.isoCode, subjectLabel: assessments.subjectLabel, organisationId: assessments.organisationId, orgName: organisations.legalName })
    .from(assessments).innerJoin(countries, eq(countries.id, assessments.destinationCountryId)).leftJoin(organisations, eq(organisations.id, assessments.organisationId)).where(eq(assessments.id, id));
  if (!a) return null;
  const results = await db
    .select({ id: assessmentResults.id, outcome: assessmentResults.outcome, trace: assessmentResults.trace, missing: assessmentResults.missingAnswerKeys, verifiedAt: assessmentResults.routeVerifiedAt, disclaimerVersion: assessmentResults.disclaimerVersion, routeName: immigrationRoutes.officialName, slug: immigrationRoutes.slug, versionId: assessmentResults.routeVersionId })
    .from(assessmentResults).innerJoin(immigrationRoutes, eq(immigrationRoutes.id, assessmentResults.routeId)).where(eq(assessmentResults.assessmentId, id));
  const explanations = new Map(
    (await db.select({ id: eligibilityRules.id, explanation: eligibilityRules.explanation }).from(eligibilityRules)
      .where(inArray(eligibilityRules.routeVersionId, results.length ? results.map((r) => r.versionId) : ["00000000-0000-0000-0000-000000000000"]))).map((e) => [e.id, e.explanation as Record<string, string>]),
  );
  const order = { potentially_meets: 0, more_information_required: 1, does_not_appear_to_meet: 2 } as const;
  return { ...a, results: results.sort((x, y) => order[x.outcome] - order[y.outcome]), explanations };
}

export async function myAssessments(db: DbLike, userId: string) {
  return db.select({ id: assessments.id, iso: countries.isoCode, completedAt: assessments.completedAt })
    .from(assessments).innerJoin(clients, eq(clients.id, assessments.clientId)).innerJoin(countries, eq(countries.id, assessments.destinationCountryId))
    .where(eq(clients.userId, userId)).orderBy(desc(assessments.createdAt)).limit(20);
}

/** Checks the HR team made for its employees, newest first. */
export async function orgAssessments(db: DbLike, organisationId: string) {
  return db.select({ id: assessments.id, iso: countries.isoCode, completedAt: assessments.completedAt, subjectLabel: assessments.subjectLabel })
    .from(assessments).innerJoin(countries, eq(countries.id, assessments.destinationCountryId))
    .where(eq(assessments.organisationId, organisationId)).orderBy(desc(assessments.createdAt)).limit(50);
}
