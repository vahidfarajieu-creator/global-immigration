import { NextResponse, type NextRequest } from "next/server";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { rateLimit } from "@/lib/rate-limit";
import { exportMyData } from "@/modules/compliance/data-requests";

/**
 * Downloads the signed-in person's data as JSON. POST only, and the request must come from our own pages
 * (Origin check), so another site cannot trigger it. The file is generated on demand and never stored.
 */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new NextResponse("Forbidden", { status: 403 });
  const p = await currentPrincipal();
  if (!p) return new NextResponse("Unauthorized", { status: 401 });
  if (!rateLimit(`export:${p.userId}`, 5, 60 * 60_000).allowed) return new NextResponse("Too many requests", { status: 429 });
  const data = await asCurrentUser((tx) => exportMyData(tx, p.userId));
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
