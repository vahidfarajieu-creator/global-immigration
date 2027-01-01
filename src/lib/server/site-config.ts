import "server-only";
import { applyOverrides, approvedTranslations, type Tree } from "@/modules/platform/translations";
import { getSettings, SETTINGS, type SettingKey } from "@/modules/platform/settings";

/**
 * What staff can change without a release and every page shows: contact details, notices, switches and approved texts.
 * Kept in memory for a short time so a page view does not cost extra queries; a change is visible within half a minute.
 */
const TTL_MS = 30_000;
const PUBLIC_KEYS = (Object.keys(SETTINGS) as SettingKey[]).filter((k) => k.startsWith("public."));
type PublicSettings = Awaited<ReturnType<typeof getSettings>>;
type Texts = { key: string; value: string }[];

const g = globalThis as unknown as { __giSite?: Map<string, { at: number; value: unknown }> };
const store = (g.__giSite ??= new Map());
async function remember<T>(key: string, load: () => Promise<T>, fallback: T): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  // During `next build` there is no database; the built-in values are used and nothing is cached into the pages.
  if (process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_URL) return fallback;
  try {
    const value = await load();
    store.set(key, { at: Date.now(), value });
    return value;
  } catch (e) {
    console.error("site-config", key, e instanceof Error ? e.message : e);
    return (hit?.value as T) ?? fallback;
  }
}
/** Called after staff save a setting or a text, so the person who changed it sees it at once. */
export const forgetSiteConfig = () => store.clear();

const defaults = Object.fromEntries(PUBLIC_KEYS.map((k) => [k, SETTINGS[k].fallback])) as PublicSettings;
export async function siteSettings(): Promise<PublicSettings> {
  return remember("settings", async () => {
    const { asPublic } = await import("./db-context");
    return asPublic((tx) => getSettings(tx, PUBLIC_KEYS));
  }, defaults);
}

export async function withApprovedTexts(locale: string, messages: Tree): Promise<Tree> {
  const rows = await remember<Texts>(`texts:${locale}`, async () => {
    const { asPublic } = await import("./db-context");
    return asPublic((tx) => approvedTranslations(tx, locale));
  }, []);
  return rows.length ? applyOverrides(messages, rows) : messages;
}
