import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db/client";
import { withRequestContext } from "@/db/context";
import { appUrl } from "@/lib/seo";
import { gatewayFromEnv } from "@/modules/payments/gateway";
import { completePayment, PaymentError } from "@/modules/payments/service";
import type { DbLike } from "@/modules/identity/types";

export const dynamic = "force-dynamic";

/**
 * Gateway return URL (Zarinpal sends ?Authority=…&Status=OK|NOK). There is no logged-in user here, so the payment is
 * settled in a narrow finance context; the gateway's verify call, not the query string, decides whether it succeeded.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const locale = /^[a-z]{2}$/.test(q.get("locale") ?? "") ? q.get("locale")! : "fa";
  const authority = (q.get("Authority") ?? "").slice(0, 200);
  const status = q.get("Status") === "OK" ? "OK" : "NOK";
  const back = new URL(`/${locale}/account/invoices`, appUrl());
  if (!authority) {
    back.searchParams.set("error", "not_found");
    return NextResponse.redirect(back, 303);
  }
  try {
    const gw = gatewayFromEnv();
    const r = await withRequestContext(db, { userId: null, roles: ["finance_manager"] }, (tx) => completePayment(tx as unknown as DbLike, gw, { authority, status }));
    back.searchParams.set("payment", r.status);
    if (r.refId) back.searchParams.set("ref", r.refId);
  } catch (e) {
    back.searchParams.set("error", e instanceof PaymentError ? e.code : "gateway_failed");
  }
  return NextResponse.redirect(back, 303);
}
