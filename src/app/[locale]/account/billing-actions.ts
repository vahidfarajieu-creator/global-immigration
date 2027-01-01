"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/forms/action-form";
import { rateLimit } from "@/lib/rate-limit";
import { appUrl } from "@/lib/seo";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { siteSettings } from "@/lib/server/site-config";
import * as ap from "@/modules/appointments/service";
import { ensureClient } from "@/modules/clients/service";
import { gatewayFromEnv, GatewayError } from "@/modules/payments/gateway";
import * as pay from "@/modules/payments/service";
import { myProfessionalId } from "@/modules/professionals/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const loc = (f: FormData) => (/^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa");

async function principal() {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  return p;
}

/** Sends the browser to the payment gateway for an invoice. */
export async function payAction(f: FormData) {
  const locale = loc(f);
  const p = await principal();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`pay:${p.userId}:${ip}`, 10, 3_600_000).allowed) redirect(`/${locale}/account/invoices?error=rate_limited`);
  let url = "";
  try {
    const gw = gatewayFromEnv();
    const r = await asCurrentUser((tx) => pay.startPayment(tx, gw, { invoiceId: s(f, "invoiceId"), callbackUrl: `${appUrl()}/api/payments/callback?locale=${locale}`, actorId: p.userId }));
    url = r.redirectUrl;
  } catch (e) {
    const code = e instanceof pay.PaymentError ? e.code : e instanceof GatewayError ? "gateway_failed" : null;
    if (!code) throw e;
    redirect(`/${locale}/account/invoices?error=${code}`);
  }
  redirect(url);
}

async function run(op: () => Promise<unknown>): Promise<FormState> {
  try {
    await op();
  } catch (e) {
    if (e instanceof ap.AppointmentError) return { error: e.code };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: true };
}

export async function bookAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) return { error: "sign_in" };
  if (!rateLimit(`book:${p.userId}`, 10, 3_600_000).allowed) return { error: "rate_limited" };
  if (!(await siteSettings())["public.booking_enabled"]) return { error: "not_allowed" };
  const startsAt = new Date(s(f, "slot"));
  const serviceId = /^[0-9a-f-]{36}$/i.test(s(f, "serviceId")) ? s(f, "serviceId") : null;
  return run(() => asCurrentUser(async (tx) => {
    await ensureClient(tx, p.userId);
    return ap.requestAppointment(tx, p.userId, { professionalId: s(f, "professionalId"), startsAt, serviceId });
  }));
}

export async function appointmentStatusAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await principal();
  const status = s(f, "status") as ap.AppointmentStatus;
  if (!["confirmed", "completed", "cancelled", "no_show"].includes(status)) return { error: "invalid_input" };
  return run(() => asCurrentUser((tx) => ap.setStatus(tx, p.userId, s(f, "id"), status, s(f, "meetingUrl") || null)));
}

export async function addHoursAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await principal();
  return run(() => asCurrentUser(async (tx) => {
    const pid = await myProfessionalId(tx, p.userId);
    if (!pid) throw new ap.AppointmentError("not_allowed");
    await ap.addHours(tx, pid, { weekday: Number(s(f, "weekday")), start: s(f, "start"), end: s(f, "end") });
  }));
}

export async function removeHoursAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await principal();
  return run(() => asCurrentUser(async (tx) => {
    const pid = await myProfessionalId(tx, p.userId);
    if (!pid) throw new ap.AppointmentError("not_allowed");
    await ap.removeHours(tx, pid, s(f, "id"));
  }));
}
