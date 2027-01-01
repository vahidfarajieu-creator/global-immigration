import type { MetadataRoute } from "next";
import { LOCALE_CODES } from "@/i18n/locales";
import { asPublic } from "@/lib/server/db-context";
import { listAllPublishedForSitemap } from "@/modules/content/service";
import { listCountries, listPublishedRoutesForSitemap } from "@/modules/intelligence/countries";
import { appUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const STATIC_PATHS = ["", "/countries", "/eligibility", "/assistant", "/professionals", "/services", "/knowledge", "/news", "/faq", "/pricing", "/contact"];
const ARTICLE_PATH: Record<string, (slug: string) => string | null> = {
  page: (s) => ({ about: "/about", "employer-solutions": "/employers" })[s] ?? null,
  legal_policy: (s) => `/legal/${s}`,
  service: (s) => `/services/${s}`,
  knowledge: (s) => `/knowledge/${s}`,
  news: (s) => `/news/${s}`,
  faq: () => null,
};

/** Only published content and verified countries are listed; each URL carries its hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const alt = (path: string, locales: readonly string[]) => Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`]));
  const out: MetadataRoute.Sitemap = [];
  for (const p of STATIC_PATHS) for (const l of LOCALE_CODES) out.push({ url: `${base}/${l}${p}`, alternates: { languages: alt(p, LOCALE_CODES) } });

  const [articles, countries, routes] = await Promise.all([asPublic(listAllPublishedForSitemap), asPublic(listCountries), asPublic(listPublishedRoutesForSitemap)]);
  const byPath = new Map<string, { locales: string[]; updatedAt: Date }>();
  for (const a of articles) {
    const path = ARTICLE_PATH[a.type]?.(a.slug);
    if (!path) continue;
    const e = byPath.get(path) ?? { locales: [], updatedAt: a.updatedAt };
    if (!e.locales.includes(a.locale)) e.locales.push(a.locale);
    if (a.updatedAt > e.updatedAt) e.updatedAt = a.updatedAt;
    byPath.set(path, e);
  }
  for (const c of countries.filter((c) => c.verificationStatus === "verified")) {
    byPath.set(`/countries/${c.isoCode.toLowerCase()}`, { locales: [...LOCALE_CODES], updatedAt: c.lastReviewedAt ?? new Date() });
  }
  for (const r of routes) {
    byPath.set(`/countries/${r.isoCode.toLowerCase()}/routes/${r.slug}`, { locales: [...LOCALE_CODES], updatedAt: r.verifiedAt ?? new Date() });
  }
  for (const [path, e] of byPath) {
    for (const l of e.locales) out.push({ url: `${base}/${l}${path}`, lastModified: e.updatedAt, alternates: { languages: alt(path, e.locales) } });
  }
  return out;
}
