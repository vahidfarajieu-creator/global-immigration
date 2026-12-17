"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { isRoleKey } from "@/lib/rbac/roles";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import * as adm from "@/modules/identity/admin";
import * as dr from "@/modules/compliance/data-requests";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/** Runs one staff operation inside the caller's database context (so the role-change triggers see the actor). */
async function run(f: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], a: adm.Actor) => Promise<unknown>) {
  const p = await staffActionPrincipal();
  const back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  let error: string | null = null;
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
  } catch (e) {
    if (e instanceof adm.AdminError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else if (/role_change|last_super_admin|organisation_not_verified/.test(`${(e as Error).message} ${(e as { cause?: Error }).cause?.message ?? ""}`)) error = "forbidden";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(error ? `${back}?error=${error}` : `${back}?ok=1`);
}

export async function grantRoleAction(f: FormData) {
  const role = s(f, "role");
  await run(f, (tx, a) => (isRoleKey(role) ? adm.grantRole(tx, a, s(f, "userId"), role) : Promise.reject(new adm.AdminError("not_assignable"))));
}
export async function revokeRoleAction(f: FormData) {
  const role = s(f, "role");
  await run(f, (tx, a) => (isRoleKey(role) ? adm.revokeRole(tx, a, s(f, "userId"), role) : Promise.reject(new adm.AdminError("not_assignable"))));
}
export async function userStatusAction(f: FormData) {
  await run(f, (tx, a) => adm.setUserStatus(tx, a, s(f, "userId"), s(f, "status") === "active" ? "active" : "suspended"));
}
export async function decideOrganisationAction(f: FormData) {
  const d = s(f, "decision");
  await run(f, (tx, a) => adm.decideOrganisation(tx, a, s(f, "orgId"), d === "verified" || d === "rejected" ? d : "suspended"));
}


async function runRequest(f: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], a: dr.Actor) => Promise<unknown>) {
  const p = await staffActionPrincipal();
  const back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  let error: string | null = null;
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
  } catch (e) {
    if (e instanceof dr.DataRequestError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(error ? `${back}?error=${error}` : `${back}?ok=1`);
}
export async function advanceRequestAction(f: FormData) {
  await runRequest(f, (tx, a) => dr.advanceRequest(tx, a, s(f, "id"), s(f, "status") === "identity_check" ? "identity_check" : "in_progress"));
}
export async function closeRequestAction(f: FormData) {
  await runRequest(f, (tx, a) => dr.closeRequest(tx, a, s(f, "id"), s(f, "outcome") === "completed" ? "completed" : "rejected", s(f, "note")));
}
export async function eraseAction(f: FormData) {
  if (f.get("confirm") !== "on") return runRequest(f, () => Promise.reject(new dr.DataRequestError("invalid_state")));
  await runRequest(f, (tx, a) => dr.executeErasure(tx, a, s(f, "id")));
}
