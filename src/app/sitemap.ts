import type { MetadataRoute } from "next";
import { LOCALE_CODES } from "@/i18n/locales";

/** Phase 1: localised home pages only. Country/route/article URLs are added from the DB in Phases 2–3. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return LOCALE_CODES.map((l) => ({
    url: `${base}/${l}`,
    alternates: { languages: Object.fromEntries(LOCALE_CODES.map((x) => [x, `${base}/${x}`])) },
  }));
}
