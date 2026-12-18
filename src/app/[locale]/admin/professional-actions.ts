"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import * as pro from "@/modules/professionals/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

async function run(f: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], a: pro.Actor) => Promise<unknown>) {
  const p = await staffActionPrincipal();
  const back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  let error: string | null = null;
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
  } catch (e) {
    if (e instanceof pro.ProfessionalError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else if (e instanceof ZodError) error = "invalid_input";
    else if (/professional_protected|verification_reviewer_only|role_change/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) error = "forbidden";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(error ? `${back}?error=${error}` : `${back}?ok=1`);
}

export async function decideCheckAction(f: FormData) {
  await run(f, (tx, a) => pro.decideCheck(tx, a, s(f, "checkId"), { result: s(f, "result") === "passed" ? "passed" : "failed", notes: s(f, "notes"), expiresAt: s(f, "expiresAt") }));
}
export async function decideCountryAction(f: FormData) {
  await run(f, (tx, a) => pro.decideCountry(tx, a, s(f, "jurisdictionId"), s(f, "approve") === "1", s(f, "validTo")));
}
export async function decideProfessionalAction(f: FormData) {
  const d = s(f, "decision");
  await run(f, (tx, a) => pro.decide(tx, a, s(f, "professionalId"), d === "verified" || d === "rejected" ? d : "suspended", s(f, "notes")));
}
export async function publishProfessionalAction(f: FormData) {
  await run(f, (tx, a) => pro.setPublished(tx, a, s(f, "professionalId"), s(f, "publish") === "1"));
}
