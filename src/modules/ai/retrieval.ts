import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { countries, immigrationRoutes, routeSources, routeVersions } from "@/db/schema";
import type { DbLike } from "@/modules/identity/types";
import { ROUTE_SECTIONS, type RouteContent } from "@/modules/intelligence/route-content";
import { normalise, terms } from "./text";

export interface Passage {
  key: string;
  iso: string;
  routeSlug: string;
  routeName: string;
  section: string;
  text: string;
  verifiedAt: Date;
  sources: { id: string; title: string; url: string; publisher: string; verifiedAt: Date }[];
  score: number;
}

/**
 * Retrieval over verified, published route versions only (never drafts, never unverified sources). Scoring is a
 * transparent term overlap, boosted when the question names the country or the route.
 */
export async function retrieve(db: DbLike, question: string, locale: string, k = 5): Promise<Passage[]> {
  const q = terms(question);
  if (!q.length) return [];
  const rows = await db
    .select({ versionId: routeVersions.id, content: routeVersions.content, verifiedAt: routeVersions.verifiedAt, iso: countries.isoCode, slug: immigrationRoutes.slug, name: immigrationRoutes.officialName })
    .from(immigrationRoutes)
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .where(and(eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published"), eq(routeVersions.verificationStatus, "verified"), isNotNull(routeVersions.verifiedAt)));
  if (!rows.length) return [];
  const srcRows = await db
    .select({ id: routeSources.id, versionId: routeSources.routeVersionId, title: routeSources.title, url: routeSources.url, publisher: routeSources.publisher, verifiedAt: routeSources.verifiedAt })
    .from(routeSources)
    .where(and(inArray(routeSources.routeVersionId, rows.map((r) => r.versionId)), eq(routeSources.verificationStatus, "verified"), isNotNull(routeSources.verifiedAt)));
  const names = (iso: string) => ["fa", "en"].map((l) => { try { return normalise(new Intl.DisplayNames([l], { type: "region" }).of(iso) ?? ""); } catch { return ""; } });
  const nq = normalise(question);
  const out: Passage[] = [];
  for (const r of rows) {
    const sources = srcRows.filter((s) => s.versionId === r.versionId).map((s) => ({ id: s.id, title: s.title, url: s.url, publisher: s.publisher, verifiedAt: s.verifiedAt! }));
    if (!sources.length) continue; // nothing citable
    const c = (r.content ?? {}) as RouteContent;
    const lang = c[locale] && Object.keys(c[locale]!).length ? locale : c.fa ? "fa" : "en";
    const countryHit = names(r.iso).some((n) => n && nq.includes(n)) || new RegExp(`\\b${r.iso.toLowerCase()}\\b`).test(nq);
    const routeHit = terms(r.name).some((t) => q.includes(t));
    for (const section of ROUTE_SECTIONS) {
      const text = c[lang]?.[section]?.trim();
      if (!text) continue;
      const body = new Set(terms(`${r.name} ${section.replace("_", " ")} ${text}`));
      const overlap = q.filter((t) => body.has(t) || [...body].some((b) => b.length > 3 && (b.startsWith(t) || t.startsWith(b)))).length;
      if (!overlap && !countryHit) continue;
      const score = overlap * 10 + (countryHit ? 25 : 0) + (routeHit ? 10 : 0);
      out.push({ key: `${r.versionId}:${section}`, iso: r.iso, routeSlug: r.slug, routeName: r.name, section, text: text.slice(0, 1800), verifiedAt: r.verifiedAt!, sources, score });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, k).filter((p) => p.score >= 20);
}
