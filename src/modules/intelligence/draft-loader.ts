import { and, eq } from "drizzle-orm";
import { authorities, countries, immigrationRoutes } from "@/db/schema";
import type { CountryDraft, Cited, DraftRoute } from "@/data/country-drafts/types";
import type { RouteSection } from "@/modules/intelligence/route-content";
import * as intel from "@/modules/intelligence/service";

type Db = Parameters<typeof intel.createRoute>[0];
type Actor = Parameters<typeof intel.createRoute>[1];
const LANGS = ["fa", "en"] as const;
type Lang = (typeof LANGS)[number];
const at = (l: Lang) => (l === "fa" ? 0 : 1);

const WORDS = {
  source: { fa: "منبع", en: "Source" },
  checked: { fa: "بررسی‌شده در", en: "checked" },
  forIranians: { fa: "ویژهٔ شهروندان ایران", en: "For Iranian citizens" },
} as const;

/** Solar Hijri date in Persian, Gregorian in English. Written out, because "2027-01-01" is reordered inside Persian text. */
const dateText = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** "[title](url), checked 1 January 2027" for the sources a text cites. */
function sourceLine(draft: CountryDraft, keys: readonly string[], lang: Lang): string {
  const sep = lang === "fa" ? "، " : ", ";
  return keys
    .map((k) => {
      const s = draft.sources[k];
      if (!s) throw new Error(`${draft.iso}: unknown source "${k}"`);
      return `[${s.title.replace(/[[\]]/g, "")}](${s.url.replace(/\(/g, "%28").replace(/\)/g, "%29")})${sep}${WORDS.checked[lang]} ${dateText(s.checked, lang)}`;
    })
    .join(lang === "fa" ? "؛ " : "; ");
}

const split = (c: Cited) => ({ text: [c[0], c[1]] as const, keys: c.slice(2) as string[] });

/** Markdown summary of a country in one language: introduction, then the points for Iranian citizens. */
export function countrySummary(draft: CountryDraft, lang: Lang): string {
  const intro = split(draft.intro);
  const points = draft.iranians.map((p) => {
    const { text, keys } = split(p);
    return `- ${text[at(lang)]} (${sourceLine(draft, keys, lang)})`;
  });
  return [`${intro.text[at(lang)]} (${sourceLine(draft, intro.keys, lang)})`, `## ${WORDS.forIranians[lang]}`, points.join("\n")].join("\n\n");
}

/** Section texts of a route in one language, each followed by its sources. */
export function routeSections(draft: CountryDraft, route: DraftRoute, lang: Lang): Partial<Record<RouteSection, string>> {
  const out: Partial<Record<RouteSection, string>> = {};
  for (const [section, cited] of Object.entries(route.sections) as [RouteSection, Cited][]) {
    const { text, keys } = split(cited);
    out[section] = `${text[at(lang)]}\n\n${WORDS.source[lang]}: ${sourceLine(draft, keys, lang)}`;
  }
  return out;
}

/** Source keys a route uses, in order of first use. */
export function routeSourceKeys(route: DraftRoute): string[] {
  const keys = [
    ...Object.values(route.sections).flatMap((c) => split(c as Cited).keys),
    ...route.requirements.map((r) => r.source),
    ...route.fees.map((f) => f.source),
  ];
  return [...new Set(keys)];
}

/** Points a reviewer must settle before the route can be approved. Empty when there are none. */
export function openPoints(draft: CountryDraft, route: DraftRoute): string[] {
  const recheck = routeSourceKeys(route).flatMap((k) => (draft.sources[k]!.recheck ? [`Open "${draft.sources[k]!.title}" again: ${draft.sources[k]!.recheck}.`] : []));
  return [...(route.reviewerNotes ?? []), ...recheck];
}

export function changeSummary(draft: CountryDraft, route: DraftRoute): string {
  const points = openPoints(draft, route);
  const head = "First draft, researched and written by AI from the official pages listed as sources. Nobody has checked it yet: compare every figure with its source.";
  return (points.length ? `${head}\n\nTo settle before approval:\n${points.map((p) => `- ${p}`).join("\n")}` : head).slice(0, 2000);
}

export interface LoadResult {
  iso: string;
  summary: "saved" | "kept";
  authoritiesAdded: number;
  submitted: string[];
  leftAsDraft: string[];
  skipped: string[];
}

/**
 * Saves one country's researched drafts through the normal editing functions, as the given staff member.
 * Nothing is verified or published here. A route with open points stays a draft; the others go to the review queue.
 * Safe to run again: existing routes, authorities and summaries are never changed.
 */
export async function loadCountryDraft(db: Db, actor: Actor, draft: CountryDraft): Promise<LoadResult> {
  const [country] = await db.select().from(countries).where(eq(countries.isoCode, draft.iso)).limit(1);
  if (!country) throw new intel.IntelligenceError("not_found");
  const result: LoadResult = { iso: draft.iso, summary: "kept", authoritiesAdded: 0, submitted: [], leftAsDraft: [], skipped: [] };

  const profile = (country.profile ?? {}) as Record<string, { summary?: string } | undefined>;
  if (country.verificationStatus !== "verified" && !LANGS.some((l) => profile[l]?.summary)) {
    for (const l of LANGS) await intel.updateCountryProfile(db, actor, { iso: draft.iso, locale: l, summary: countrySummary(draft, l) });
    result.summary = "saved";
  }

  const authorityIds: string[] = [];
  for (const a of draft.authorities) {
    const [found] = await db.select({ id: authorities.id }).from(authorities).where(and(eq(authorities.countryId, country.id), eq(authorities.officialUrl, a.url))).limit(1);
    if (found) authorityIds.push(found.id);
    else {
      authorityIds.push((await intel.addAuthority(db, actor, { iso: draft.iso, name: { fa: a.name[0], en: a.name[1] }, officialUrl: a.url })).id);
      result.authoritiesAdded++;
    }
  }

  for (const route of draft.routes) {
    const [exists] = await db.select({ id: immigrationRoutes.id }).from(immigrationRoutes).where(and(eq(immigrationRoutes.countryId, country.id), eq(immigrationRoutes.slug, route.slug))).limit(1);
    if (exists) {
      result.skipped.push(route.slug);
      continue;
    }
    const { version } = await intel.createRoute(db, actor, {
      iso: draft.iso,
      slug: route.slug,
      category: route.category,
      officialName: route.officialName,
      authorityId: route.authority === undefined ? "" : authorityIds[route.authority],
    });
    for (const l of LANGS) {
      await intel.saveVersionContent(db, actor, { versionId: version.id, locale: l, sections: routeSections(draft, route, l), changeSummary: changeSummary(draft, route) });
    }
    const sourceIds = new Map<string, string>();
    for (const key of routeSourceKeys(route)) {
      const s = draft.sources[key]!;
      const row = await intel.addSource(db, actor, { versionId: version.id, type: s.type, title: s.title, url: s.url, publisher: s.publisher }, new Date(`${s.checked}T12:00:00Z`));
      sourceIds.set(key, row.id);
    }
    for (const r of route.requirements) {
      await intel.addRequirement(db, actor, { versionId: version.id, type: r.type, code: r.code, description: { fa: r.text[0], en: r.text[1] }, isMandatory: !r.optional, sourceId: sourceIds.get(r.source)! });
    }
    for (const f of route.fees) {
      const checked = draft.sources[f.source]!.checked;
      const label = f.from ? f.label : ([`${f.label[0]} (${WORDS.checked.fa} ${dateText(checked, "fa")})`, `${f.label[1]} (${WORDS.checked.en} ${dateText(checked, "en")})`] as const);
      await intel.addFee(db, actor, {
        versionId: version.id,
        label: { fa: label[0], en: label[1] },
        amount: f.amount,
        currency: f.currency,
        appliesTo: f.appliesTo,
        effectiveFrom: f.from ?? checked,
        sourceId: sourceIds.get(f.source)!,
      });
    }
    if (openPoints(draft, route).length) result.leftAsDraft.push(route.slug);
    else {
      await intel.submitVersion(db, actor, version.id);
      result.submitted.push(route.slug);
    }
  }
  return result;
}
