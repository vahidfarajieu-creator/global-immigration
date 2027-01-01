"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import * as ai from "@/modules/ai/service";
import { llmFromEnv } from "@/modules/ai/llm";
import { asVisitor } from "../eligibility/ctx";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const UUID = /^[0-9a-f-]{36}$/i;

export async function askAction(f: FormData) {
  const locale = s(f, "locale") === "en" ? "en" : "fa";
  const conv = UUID.test(s(f, "c")) ? s(f, "c") : null;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`ai:${ip}`, 20, 3_600_000).allowed) redirect(`/${locale}/assistant?${conv ? `c=${conv}&` : ""}error=rate_limited`);
  let id = conv;
  try {
    const r = await asVisitor((tx, who) => ai.ask(tx, who, { question: s(f, "q"), locale, conversationId: conv }, llmFromEnv()), true);
    id = r.conversationId;
  } catch (e) {
    if (!(e instanceof ai.AiError)) throw e;
    redirect(`/${locale}/assistant?${conv ? `c=${conv}&` : ""}error=${e.code}`);
  }
  redirect(`/${locale}/assistant?c=${id}#end`);
}

export async function feedbackAction(f: FormData) {
  const locale = s(f, "locale") === "en" ? "en" : "fa";
  const conv = UUID.test(s(f, "c")) ? s(f, "c") : "";
  const rating = s(f, "rating") === "up" ? 1 : -1;
  await asVisitor((tx, who) => ai.feedback(tx, who.userId, s(f, "m"), rating as 1 | -1)).catch((e) => { if (!(e instanceof ai.AiError)) throw e; });
  redirect(`/${locale}/assistant?c=${conv}&thanks=1#end`);
}
