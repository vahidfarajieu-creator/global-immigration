"use server";
import { field, formLocale, numeric, perform } from "@/lib/server/form-action";
import { AssistantError, documentChecklist, documentCompleteness, employerAssistant } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
import * as fin from "@/modules/finance/service";
import { myProfessionalId } from "@/modules/professionals/service";
import type { DbLike } from "@/modules/identity/types";

async function mine(tx: DbLike, userId: string) {
  const id = await myProfessionalId(tx, userId);
  if (!id) throw new fin.FinanceError("not_found");
  return id;
}

export async function checkDocumentsAction(f: FormData) {
  await perform(f, async (tx, a) => `/${field(f, "back")}?run=${await documentCompleteness(tx, a.userId, { caseId: field(f, "caseId"), locale: formLocale(f) })}#assistant`);
}
export async function checklistAction(f: FormData) {
  await perform(f, async (tx, a) => {
    if (!/^[0-9a-f-]{36}$/i.test(field(f, "routeId"))) throw new AssistantError("invalid_input");
    return `/account/checklist?run=${await documentChecklist(tx, a.userId, { routeId: field(f, "routeId"), locale: formLocale(f) }, llmFromEnv())}`;
  });
}
export async function employerAssistantAction(f: FormData) {
  await perform(f, async (tx, a) => `/account/employer/${field(f, "orgId")}?run=${await employerAssistant(tx, a.userId, { organisationId: field(f, "orgId"), question: field(f, "question"), locale: formLocale(f) }, llmFromEnv())}#assistant`);
}
export async function addServiceAction(f: FormData) {
  await perform(f, async (tx, a) => void (await fin.addMyService(tx, a.userId, await mine(tx, a.userId), { title: { fa: field(f, "titleFa"), en: field(f, "titleEn") }, price: numeric(field(f, "price")), currency: field(f, "currency") || "IRR", durationMinutes: Number(field(f, "duration")) })));
}
export async function serviceActiveAction(f: FormData) {
  await perform(f, async (tx, a) => fin.setMyServiceActive(tx, a.userId, await mine(tx, a.userId), field(f, "id"), field(f, "active") === "1"));
}
