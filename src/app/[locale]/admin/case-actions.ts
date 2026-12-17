"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import * as cs from "@/modules/cases/service";
import * as ds from "@/modules/documents/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const on = (f: FormData, k: string) => f.get(k) === "on";

/** Runs one staff case operation as the signed-in staff member and returns to the page with ?ok or ?error. */
async function run(f: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], a: cs.Actor) => Promise<unknown>, next?: (r: unknown) => string) {
  const p = await staffActionPrincipal();
  let back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  let error: string | null = null;
  try {
    const r = await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
    if (next) back = next(r);
  } catch (e) {
    if (e instanceof cs.CaseError || e instanceof ds.DocumentError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else if (e instanceof ZodError) error = "invalid_input";
    else if (/case_staff_only|document_protected|record_immutable/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) error = "forbidden";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(error ? `${back}?error=${error}` : `${back}?ok=1`);
}

export async function openCaseAction(f: FormData) {
  const locale = s(f, "locale") || "fa";
  await run(f, (tx, a) => cs.openCase(tx, a, { clientEmail: s(f, "clientEmail"), countryIso: s(f, "countryIso"), routeId: s(f, "routeId"), priority: s(f, "priority") as "normal" }), (r) => `/${locale}/admin/cases/${(r as { id: string }).id}`);
}
export async function assignAction(f: FormData) {
  await run(f, (tx, a) => cs.assignCase(tx, a, s(f, "caseId"), s(f, "userId")));
}
export async function unassignAction(f: FormData) {
  await run(f, (tx, a) => cs.endAssignment(tx, a, s(f, "assignmentId")));
}
export async function statusAction(f: FormData) {
  await run(f, (tx, a) => cs.changeStatus(tx, a, s(f, "caseId"), s(f, "status") as cs.CaseStatus, s(f, "reason")));
}
export async function priorityAction(f: FormData) {
  await run(f, (tx, a) => cs.setPriority(tx, a, s(f, "caseId"), s(f, "priority") as "normal"));
}
export async function taskAction(f: FormData) {
  await run(f, (tx, a) => cs.addTask(tx, a, s(f, "caseId"), { title: s(f, "title"), description: s(f, "description"), dueAt: s(f, "dueAt"), priority: (s(f, "priority") || "normal") as "normal", visibleToClient: on(f, "visibleToClient"), assigneeId: s(f, "assigneeId") }));
}
export async function taskStatusAction(f: FormData) {
  await run(f, (tx, a) => cs.setTaskStatus(tx, a, s(f, "taskId"), s(f, "status") as "done"));
}
export async function deadlineAction(f: FormData) {
  await run(f, (tx, a) => cs.addDeadline(tx, a, s(f, "caseId"), { label: s(f, "label"), dueAt: s(f, "dueAt"), isStatutory: on(f, "isStatutory") }));
}
export async function deadlineMetAction(f: FormData) {
  await run(f, (tx, a) => cs.markDeadlineMet(tx, a, s(f, "deadlineId")));
}
export async function noteAction(f: FormData) {
  await run(f, (tx, a) => cs.addNote(tx, a, s(f, "caseId"), { body: s(f, "body"), isInternal: s(f, "visibility") !== "client" }));
}
export async function requestDocumentAction(f: FormData) {
  await run(f, (tx, a) => ds.requestDocument(tx, a, s(f, "caseId"), { documentType: s(f, "documentType") as "other", instructions: s(f, "instructions"), dueAt: s(f, "dueAt") }));
}
export async function cancelRequestAction(f: FormData) {
  await run(f, (tx, a) => ds.cancelRequest(tx, a, s(f, "requestId")));
}
export async function reviewAction(f: FormData) {
  const d = s(f, "decision");
  await run(f, (tx, a) => ds.reviewDocument(tx, a, s(f, "documentId"), d === "accepted" || d === "rejected" ? d : "under_review", s(f, "comments")));
}
