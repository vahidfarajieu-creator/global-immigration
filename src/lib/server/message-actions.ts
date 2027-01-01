"use server";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/forms/action-form";
import { rateLimit } from "@/lib/rate-limit";
import { asCurrentUser } from "@/lib/server/db-context";
import { errorCode, field, formLocale, perform } from "@/lib/server/form-action";
import { currentPrincipal } from "@/lib/server/session";
import * as msg from "@/modules/messaging/service";

const limited = (userId: string) => !rateLimit(`message:${userId}`, 60, 60 * 60_000).allowed;
const tooMany = () => Object.assign(new Error("rate_limited"), { code: "rate_limited" });

export async function replyAction(f: FormData) {
  await perform(f, async (tx, a) => {
    if (limited(a.userId)) throw tooMany();
    await msg.sendMessage(tx, a.userId, field(f, "conversationId"), field(f, "body"), field(f, "documentId") || null);
  });
}
export async function closeAction(f: FormData) {
  await perform(f, (tx, a) => msg.setClosed(tx, a.userId, field(f, "conversationId"), field(f, "closed") === "1"));
}
/** Starts a support or employer conversation and opens it. */
export async function startAction(f: FormData) {
  await perform(f, async (tx, a) => {
    if (limited(a.userId)) throw tooMany();
    const kind = field(f, "kind") === "employer" ? "employer" as const : "support" as const;
    const id = await msg.startConversation(tx, a.userId, { kind, subject: field(f, "subject"), body: field(f, "body"), organisationId: kind === "employer" ? field(f, "organisationId") : undefined });
    return `/account/messages/${id}`;
  });
}
/** Opens (or creates) the message thread of a case, for the client or the team. */
export async function openCaseThreadAction(f: FormData) {
  const area = field(f, "area") === "admin" ? "admin" : "account";
  await perform(f, async (tx, a) => `/${area}/messages/${await msg.caseConversation(tx, a.userId, field(f, "caseId"))}`);
}
/** Question to a listed professional, from the public profile page. */
export async function askProfessionalAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) redirect(`/${formLocale(f)}/login`);
  if (limited(p.userId)) return { error: "rate_limited" };
  try {
    await asCurrentUser((tx) => msg.startConversation(tx, p.userId, { kind: "enquiry", professionalId: field(f, "professionalId"), subject: field(f, "subject"), body: field(f, "body") }));
  } catch (e) {
    const code = errorCode(e);
    if (!code) throw e;
    return { error: code };
  }
  return { done: true };
}
