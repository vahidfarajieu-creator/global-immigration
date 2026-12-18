"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import type { FormState } from "@/components/forms/action-form";
import { asCurrentUser } from "@/lib/server/db-context";
import { fileDeps } from "@/lib/server/files/deps";
import { rateLimit } from "@/lib/rate-limit";
import { currentPrincipal } from "@/lib/server/session";
import { DocumentError } from "@/modules/documents/service";
import * as pro from "@/modules/professionals/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

async function run(op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], p: { userId: string; roles: never }) => Promise<unknown>): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles as never }));
  } catch (e) {
    if (e instanceof pro.ProfessionalError || e instanceof DocumentError) return { error: e.code };
    if (e instanceof ZodError) return { error: "invalid_input" };
    if (/professional_protected|verified_locked/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) return { error: "invalid_state" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: true };
}
/** For plain forms (buttons): run, then come back to the page with ?ok or ?error. */
async function runAndReturn(f: FormData, op: Parameters<typeof run>[0]) {
  const r = await run(op);
  const back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  redirect(r.error ? `${back}?error=${r.error}` : `${back}?ok=1`);
}

export async function registerProfessionalAction(f: FormData) {
  await runAndReturn(f, (tx, p) => pro.register(tx, p.userId));
}
export async function proProfileAction(_: FormState, f: FormData) {
  return run((tx, p) => pro.updateProfile(tx, p.userId, { bioFa: s(f, "bioFa"), bioEn: s(f, "bioEn"), specialisms: f.getAll("specialisms").map(String) as never }));
}
export async function qualificationAction(_: FormState, f: FormData) {
  return run((tx, p) => pro.addQualification(tx, p.userId, { title: s(f, "title"), institution: s(f, "institution"), countryCode: s(f, "countryCode"), awardedOn: s(f, "awardedOn") }));
}
export async function registrationAction(_: FormState, f: FormData) {
  return run((tx, p) => pro.addRegistration(tx, p.userId, { regulatorName: s(f, "regulatorName"), registrationNumber: s(f, "registrationNumber"), countryCode: s(f, "countryCode"), publicRegisterUrl: s(f, "publicRegisterUrl"), validTo: s(f, "validTo") }));
}
export async function languageAction(_: FormState, f: FormData) {
  return run((tx, p) => pro.addLanguage(tx, p.userId, s(f, "languageCode"), s(f, "proficiency")));
}
export async function countryRequestAction(_: FormState, f: FormData) {
  return run((tx, p) => pro.requestCountry(tx, p.userId, s(f, "countryIso"), s(f, "registrationId") || null));
}
export async function evidenceAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  if (!rateLimit(`evidence:${p.userId}`, 20, 60 * 60_000).allowed) return { error: "rate_limited" };
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "empty" };
  if (file.size > 20 * 1024 * 1024) return { error: "too_large" };
  const data = Buffer.from(await file.arrayBuffer());
  return run((tx, a) => pro.submitEvidence(tx, a, fileDeps(), s(f, "type") as "identity", { name: file.name, data }));
}
export async function removeProItemAction(f: FormData) {
  const kind = s(f, "kind");
  if (!["qualification", "registration", "language", "country"].includes(kind)) return;
  await runAndReturn(f, (tx, p) => pro.removeItem(tx, p.userId, kind as "language", s(f, "id")));
}
export async function submitProfessionalAction(f: FormData) {
  await runAndReturn(f, (tx, p) => pro.submitForVerification(tx, p.userId));
}
