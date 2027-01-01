import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { LOCALE_CODES } from "@/i18n/locales";
import { rateLimit } from "@/lib/rate-limit";
import { asPublic } from "@/lib/server/db-context";
import { viewPath } from "@/modules/platform/views";

export const dynamic = "force-dynamic";

/** Anonymous page-view counter (see components/layout/page-view.tsx). Always answers 204. */
export async function POST(req: NextRequest) {
  const done = new Response(null, { status: 204 });
  if (req.headers.get("sec-fetch-site") !== "same-origin" || /bot|crawl|spider|headless/i.test(req.headers.get("user-agent") ?? "")) return done;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`view:${ip}`, 120, 60 * 60_000).allowed) return done;
  const v = viewPath((await req.text()).slice(0, 300), LOCALE_CODES);
  if (v) await asPublic((tx) => tx.execute(sql`select app_count_view(${v.path}, ${v.locale})`));
  return done;
}
