"use server";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/server/session";
import { QUESTION_KEYS } from "@/modules/eligibility/questions";
import { EligibilityError, runAssessment } from "@/modules/eligibility/service";
import { asVisitor } from "./ctx";

const s = (f: FormData, k: string) => (typeof f.get(k) === "string" ? (f.get(k) as string) : "");

export async function runCheckAction(f: FormData) {
  const locale = /^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa";
  const iso = s(f, "iso").toUpperCase().slice(0, 2);
  const ip = (await clientIp()) ?? "unknown";
  if (!rateLimit(`check:${ip}`, 30, 60 * 60_000).allowed) redirect(`/${locale}/eligibility?country=${iso}&error=rate_limited`);
  const answers = Object.fromEntries(QUESTION_KEYS.map((k) => [k, s(f, k)]).filter(([, v]) => v !== ""));
  let id: string;
  try {
    id = await asVisitor((tx, who) => runAssessment(tx, who, { iso, locale, answers }), true);
  } catch (e) {
    if (e instanceof EligibilityError) redirect(`/${locale}/eligibility?error=${e.code}`);
    throw e;
  }
  redirect(`/${locale}/eligibility/result/${id}`);
}
