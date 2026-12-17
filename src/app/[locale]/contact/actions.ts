"use server";
import { z } from "zod";
import { submitEnquiry, contactInput } from "@/modules/contact/service";
import { asPublic } from "@/lib/server/db-context";
import { clientIp } from "@/lib/server/session";
import { rateLimit } from "@/lib/rate-limit";

/** `values` is echoed back so the form keeps what the user typed (React resets forms after an action). */
export type ContactState = { ok?: boolean; error?: "rate_limited" | "invalid"; fields?: string[]; values?: Record<string, string>; attempt?: number };

export async function contactAction(prev: ContactState, form: FormData): Promise<ContactState> {
  const attempt = (prev.attempt ?? 0) + 1;
  const values = Object.fromEntries(
    ["name", "email", "phone", "topic", "destinationCountry", "message"].map((k) => [k, String(form.get(k) ?? "").slice(0, 5000)]),
  );
  const ip = await clientIp();
  if (!rateLimit(`contact:${ip ?? "unknown"}`, 5, 60 * 60_000).allowed) return { error: "rate_limited", values, attempt };
  const raw = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    topic: String(form.get("topic") ?? ""),
    destinationCountry: String(form.get("destinationCountry") ?? ""),
    message: String(form.get("message") ?? ""),
    consentPrivacy: form.get("consentPrivacy") === "on",
    locale: String(form.get("locale") ?? "fa"),
    website: String(form.get("website") ?? ""),
  };
  const parsed = contactInput.safeParse(raw);
  if (!parsed.success) {
    if (raw.website) return { ok: true }; // honeypot: pretend success, store nothing
    return { error: "invalid", fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))], values, attempt };
  }
  await asPublic((tx) => submitEnquiry(tx, parsed.data as z.input<typeof contactInput>, { ip }));
  return { ok: true };
}
