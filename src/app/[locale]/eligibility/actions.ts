"use server";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/server/session";
import { AssistantError, explainEligibility } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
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
  const org = s(f, "org");
  const organisation = /^[0-9a-f-]{36}$/i.test(org) ? { id: org, subjectLabel: s(f, "who").slice(0, 120) } : undefined;
  let id: string;
  try {
    id = await asVisitor((tx, who) => runAssessment(tx, who, { iso, locale, answers, organisation }), true);
  } catch (e) {
    if (e instanceof EligibilityError) redirect(`/${locale}/eligibility?error=${e.code}`);
    throw e;
  }
  redirect(`/${locale}/eligibility/result/${id}`);
}

/** Explains one finished check in plain words, from the same rules that produced it. */
export async function explainAction(f: FormData) {
  const locale = s(f, "locale") === "en" ? "en" : "fa";
  const id = s(f, "id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect(`/${locale}/eligibility`);
  const ip = (await clientIp()) ?? "unknown";
  if (!rateLimit(`explain:${ip}`, 20, 60 * 60_000).allowed) redirect(`/${locale}/eligibility/result/${id}?error=rate_limited`);
  let run: string;
  try {
    run = await asVisitor((tx, who) => explainEligibility(tx, who, { assessmentId: id, locale }, llmFromEnv()));
  } catch (e) {
    if (e instanceof AssistantError) redirect(`/${locale}/eligibility/result/${id}?error=${e.code}`);
    throw e;
  }
  redirect(`/${locale}/eligibility/result/${id}?run=${run}#explained`);
}
