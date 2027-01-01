import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import type { Tree } from "@/modules/platform/translations";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const base = (await import(`../../messages/en.json`)).default;
  let localised = {};
  try {
    localised = (await import(`../../messages/${locale}.json`)).default;
  } catch {
    // Missing file: fall back to English. The feature checklist tracks untranslated locales.
  }
  const { withApprovedTexts } = await import("@/lib/server/site-config");
  return { locale, messages: await withApprovedTexts(locale, deepMerge(base, localised) as Tree) };
});

function deepMerge(a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) && typeof a[k] === "object" ? deepMerge(a[k] as Record<string, unknown>, v as Record<string, unknown>) : v;
  }
  return out;
}
