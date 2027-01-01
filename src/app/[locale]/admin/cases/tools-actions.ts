"use server";
import { getTranslations } from "next-intl/server";
import { field, formLocale, perform } from "@/lib/server/form-action";
import { caseSummary, documentCompleteness, draftLetter } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
import { DOCUMENT_TYPES } from "@/modules/documents/service";

const to = (caseId: string, run: string) => `/admin/cases/${caseId}?run=${run}#assistant`;

export async function summaryAction(f: FormData) {
  const caseId = field(f, "caseId");
  await perform(f, async (tx, a) => to(caseId, await caseSummary(tx, a, { caseId, locale: formLocale(f) }, llmFromEnv())));
}
export async function draftAction(f: FormData) {
  const caseId = field(f, "caseId");
  const letter = field(f, "letterLocale") === "en" ? "en" : "fa";
  const t = await getTranslations({ locale: letter, namespace: "documents" });
  const labels = Object.fromEntries(DOCUMENT_TYPES.map((k) => [k, t(`types.${k}`)]));
  await perform(f, async (tx, a) => to(caseId, await draftLetter(tx, a, { caseId, template: field(f, "template"), notes: field(f, "notes"), locale: letter, labels }, llmFromEnv())));
}
export async function completenessAction(f: FormData) {
  const caseId = field(f, "caseId");
  await perform(f, async (tx, a) => to(caseId, await documentCompleteness(tx, a.userId, { caseId, locale: formLocale(f) })));
}
