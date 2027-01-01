import "server-only";
import { sql } from "drizzle-orm";
import { rateLimit } from "@/lib/rate-limit";
import { asPublic } from "./db-context";
import { scrubError, scrubPath } from "@/modules/platform/scrub";

export async function recordError(e: { path: string; method: string; message: string; digest?: string }) {
  // A failing page under load must not flood the table.
  if (!rateLimit("error-log", 200, 60 * 60_000).allowed) return;
  // Written without RETURNING: visitors may add an entry but never read one.
  await asPublic((tx) => tx.execute(sql`insert into error_events (path, method, message, digest) values (${scrubPath(e.path)}, ${e.method.slice(0, 10)}, ${scrubError(e.message) || "unknown"}, ${e.digest?.slice(0, 64) ?? null})`));
}
