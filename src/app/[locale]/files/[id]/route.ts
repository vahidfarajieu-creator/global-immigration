import { NextResponse, type NextRequest } from "next/server";
import { asCurrentUser } from "@/lib/server/db-context";
import { objectStore } from "@/lib/server/files/storage";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, currentPrincipal } from "@/lib/server/session";
import { readDocument } from "@/modules/documents/service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Streams a document to a signed-in user who may see it (row-level security decides). The file is decrypted on the
 * server; it is always sent as a download, never rendered inline, and never cached.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await currentPrincipal();
  if (!p) return new NextResponse("Unauthorized", { status: 401 });
  if (!UUID.test(id)) return new NextResponse("Not found", { status: 404 });
  if (!rateLimit(`download:${p.userId}`, 60, 10 * 60_000).allowed) return new NextResponse("Too many requests", { status: 429 });
  const ip = await clientIp();
  const r = await asCurrentUser((tx) => readDocument(tx, { userId: p.userId, roles: p.roles }, objectStore(), id, ip));
  if (!r.ok) return new NextResponse(r.code === "storage_unavailable" ? "Storage not connected" : "Not found", { status: r.code === "storage_unavailable" ? 503 : 404 });
  return new NextResponse(new Uint8Array(r.data), {
    headers: {
      "content-type": r.mime,
      "content-length": String(r.data.length),
      "content-disposition": `attachment; filename="document.${r.filename.split(".").pop()}"; filename*=UTF-8''${encodeURIComponent(r.filename)}`,
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'",
    },
  });
}
