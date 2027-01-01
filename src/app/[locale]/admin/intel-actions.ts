"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import * as intel from "@/modules/intelligence/service";
import * as el from "@/modules/eligibility/service";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import { LOCALE_CODES } from "@/i18n/locales";
import { ROUTE_SECTIONS } from "@/modules/intelligence/route-content";

const s = (f: FormData, k: string) => (typeof f.get(k) === "string" ? (f.get(k) as string) : "");
const localised = (f: FormData, prefix: string) =>
  Object.fromEntries(LOCALE_CODES.map((l) => [l, s(f, `${prefix}_${l}`).trim()]).filter(([, v]) => v));

/**
 * Runs one admin operation and returns to `back`. Known failures come back as ?error=<code>
 * so the page can show a translated message; unexpected errors still surface as 500s.
 */
async function run(form: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], actor: intel.Actor) => Promise<unknown>) {
  const p = await staffActionPrincipal();
  const back = s(form, "back").startsWith("/") ? s(form, "back").split("?")[0]! : "/";
  let error: string | null = null;
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
  } catch (e) {
    if (e instanceof intel.IntelligenceError || e instanceof el.EligibilityError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else if (e instanceof ZodError) error = "invalid_input";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(error ? `${back}?error=${error}` : `${back}?ok=1`);
}

export async function updateCountryAction(f: FormData) {
  await run(f, (tx, a) => intel.updateCountryProfile(tx, a, { iso: s(f, "iso"), locale: s(f, "locale"), summary: s(f, "summary") }));
}
export async function countryVerificationAction(f: FormData) {
  await run(f, (tx, a) => intel.setCountryVerification(tx, a, s(f, "iso"), s(f, "status") as "verified"));
}
export async function adviceAction(f: FormData) {
  await run(f, (tx, a) => intel.setAdviceEnabled(tx, a, s(f, "iso"), s(f, "enabled") === "1"));
}
export async function addAuthorityAction(f: FormData) {
  await run(f, (tx, a) => intel.addAuthority(tx, a, { iso: s(f, "iso"), name: localised(f, "name"), officialUrl: s(f, "officialUrl") }));
}
export async function verifyAuthorityAction(f: FormData) {
  await run(f, (tx, a) => intel.verifyAuthority(tx, a, s(f, "id"), s(f, "decision") as "verified"));
}
export async function createRouteAction(f: FormData) {
  const p = await staffActionPrincipal();
  const back = s(f, "back").split("?")[0]!;
  let routeId: string;
  try {
    const r = await asCurrentUser((tx) =>
      intel.createRoute(tx, { userId: p.userId, roles: p.roles }, { iso: s(f, "iso"), slug: s(f, "slug"), category: s(f, "category") as "work", officialName: s(f, "officialName"), authorityId: s(f, "authorityId") }),
    );
    routeId = r.route.id;
  } catch (e) {
    const code = e instanceof intel.IntelligenceError ? e.code : e instanceof ForbiddenError ? "forbidden" : e instanceof ZodError ? "invalid_input" : null;
    if (!code) throw e;
    redirect(`${back}?error=${code}`);
  }
  redirect(`/${s(f, "uiLocale")}/admin/routes/${routeId}`);
}
export async function saveContentAction(f: FormData) {
  const sections = Object.fromEntries(ROUTE_SECTIONS.map((k) => [k, s(f, `section_${k}`)]));
  await run(f, (tx, a) =>
    intel.saveVersionContent(tx, a, {
      versionId: s(f, "versionId"),
      locale: s(f, "locale"),
      sections,
      effectiveFrom: s(f, "effectiveFrom"),
      effectiveTo: s(f, "effectiveTo"),
      changeSummary: s(f, "changeSummary"),
    }),
  );
}
export async function addSourceAction(f: FormData) {
  await run(f, (tx, a) =>
    intel.addSource(tx, a, { versionId: s(f, "versionId"), type: s(f, "type") as "government_guidance", title: s(f, "title"), url: s(f, "url"), publisher: s(f, "publisher") }),
  );
}
export async function verifySourceAction(f: FormData) {
  await run(f, (tx, a) => intel.verifySource(tx, a, s(f, "id"), s(f, "decision") as "verified"));
}
export async function addRequirementAction(f: FormData) {
  await run(f, (tx, a) =>
    intel.addRequirement(tx, a, {
      versionId: s(f, "versionId"),
      type: s(f, "type") as "eligibility",
      code: s(f, "code"),
      description: localised(f, "desc"),
      isMandatory: s(f, "isMandatory") === "on",
      sourceId: s(f, "sourceId"),
    }),
  );
}
export async function addFeeAction(f: FormData) {
  await run(f, (tx, a) =>
    intel.addFee(tx, a, {
      versionId: s(f, "versionId"),
      label: localised(f, "label"),
      amount: s(f, "amount"),
      currency: s(f, "currency").toUpperCase(),
      appliesTo: s(f, "appliesTo") || "main_applicant",
      effectiveFrom: s(f, "effectiveFrom"),
      effectiveTo: s(f, "effectiveTo"),
      sourceId: s(f, "sourceId"),
    }),
  );
}
export async function removeItemAction(f: FormData) {
  await run(f, (tx, a) => intel.removeDraftItem(tx, a, s(f, "kind") as "fee", s(f, "id")));
}
export async function versionTransitionAction(f: FormData) {
  const op = s(f, "op");
  await run(f, async (tx, a) => {
    if (op === "submit") return intel.submitVersion(tx, a, s(f, "versionId"));
    if (op === "publish") return intel.verifyAndPublish(tx, a, s(f, "versionId"), s(f, "notes"));
    if (op === "reject") return intel.rejectVersion(tx, a, s(f, "versionId"), s(f, "notes"));
    if (op === "next") return intel.createNextVersion(tx, a, s(f, "routeId"));
    throw new intel.IntelligenceError("invalid_state");
  });
}

export async function addRuleAction(f: FormData) {
  await run(f, (tx, a) =>
    el.addRule(tx, a, {
      versionId: s(f, "versionId"),
      answerKey: s(f, "answerKey"),
      operator: s(f, "operator") as "eq",
      value: s(f, "value"),
      groupKey: s(f, "groupKey") || "default",
      isBlocking: s(f, "isBlocking") === "on",
      explanation: localised(f, "expl"),
    }),
  );
}
export async function removeRuleAction(f: FormData) {
  await run(f, (tx, a) => el.removeRule(tx, a, s(f, "id")));
}
