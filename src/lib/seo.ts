import type { Metadata } from "next";
import { LOCALE_CODES } from "@/i18n/locales";

export function appUrl() {
  return process.env.APP_URL ?? "http://localhost:3000";
}

/** Canonical + hreflang alternates for a path that exists in the given locales (default: all). */
export function localisedMetadata(locale: string, path: string, meta: { title: string; description?: string | null; locales?: string[]; noindex?: boolean }): Metadata {
  const locales = meta.locales?.length ? meta.locales : LOCALE_CODES;
  const p = path === "/" ? "" : path;
  return {
    title: meta.title,
    description: meta.description ?? undefined,
    alternates: {
      canonical: `/${locale}${p}`,
      languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${p}`])), "x-default": `/fa${p}` },
    },
    openGraph: { title: meta.title, description: meta.description ?? undefined, locale, type: "website", url: `/${locale}${p}` },
    robots: meta.noindex ? { index: false, follow: true } : undefined,
  };
}
