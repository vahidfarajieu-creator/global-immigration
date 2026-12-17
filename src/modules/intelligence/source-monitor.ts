import { and, eq, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import { routeSources, routeVersions } from "@/db/schema";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: string }>;

/** Strips markup, scripts and whitespace so cosmetic changes (ads, timestamps in scripts) don't trigger alerts. */
export function normaliseForHash(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function contentHash(html: string): string {
  return createHash("sha256").update(normaliseForHash(html), "utf8").digest("hex");
}

export interface MonitorResult {
  checked: number;
  baselined: number;
  changed: string[];
  failed: { id: string; status: number | string }[];
}

/**
 * Re-fetches every verified source of a published version. The first check records a baseline hash.
 * If the page later changes, the source and every published version citing it are marked `outdated`,
 * which shows "needs re-verification" on the public page until a person reviews it.
 * Runs as a scheduled job (outside Iran if foreign government sites are unreachable from the Iranian server).
 */
export async function checkSources(db: DbLike, fetcher: Fetcher, now = new Date()): Promise<MonitorResult> {
  const rows = await db
    .select({ s: routeSources, versionStatus: routeVersions.status })
    .from(routeSources)
    .innerJoin(routeVersions, eq(routeVersions.id, routeSources.routeVersionId))
    .where(and(eq(routeSources.verificationStatus, "verified"), eq(routeVersions.status, "published")));
  const result: MonitorResult = { checked: 0, baselined: 0, changed: [], failed: [] };
  for (const { s } of rows) {
    result.checked++;
    let res;
    try {
      res = await fetcher(s.url);
    } catch (e) {
      result.failed.push({ id: s.id, status: (e as Error).message.slice(0, 80) });
      continue;
    }
    if (!res.ok) {
      result.failed.push({ id: s.id, status: res.status });
      continue;
    }
    const hash = contentHash(res.text);
    if (!s.contentSha256) {
      await db.update(routeSources).set({ contentSha256: hash, lastCheckedAt: now }).where(eq(routeSources.id, s.id));
      result.baselined++;
    } else if (s.contentSha256 !== hash) {
      await db.update(routeSources).set({ verificationStatus: "outdated", lastCheckedAt: now }).where(eq(routeSources.id, s.id));
      if (s.routeVersionId) {
        await db.update(routeVersions).set({ verificationStatus: "outdated" }).where(and(inArray(routeVersions.id, [s.routeVersionId]), eq(routeVersions.status, "published")));
      }
      await writeAudit(db, { actorId: null, action: "route_source.changed", entityType: "route_source", entityId: s.id, before: s.contentSha256, after: hash });
      result.changed.push(s.id);
    } else {
      await db.update(routeSources).set({ lastCheckedAt: now }).where(eq(routeSources.id, s.id));
    }
  }
  return result;
}

export const httpFetcher: Fetcher = async (url) => {
  const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "GlobalImmigration-SourceMonitor/1.0" } });
  return { ok: r.ok, status: r.status, text: r.ok ? (await r.text()).slice(0, 5_000_000) : "" };
};
