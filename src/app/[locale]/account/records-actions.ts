"use server";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import type { FormState } from "@/components/forms/action-form";
import { asCurrentUser } from "@/lib/server/db-context";
import { clientIp, currentPrincipal } from "@/lib/server/session";
import * as cl from "@/modules/clients/service";
import * as dr from "@/modules/compliance/data-requests";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/** Runs a client operation as the signed-in user (row-level security applies) and maps known errors. */
async function run(op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], userId: string) => Promise<unknown>): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  try {
    await asCurrentUser((tx) => op(tx, p.userId));
  } catch (e) {
    if (e instanceof cl.ClientError || e instanceof dr.DataRequestError) return { error: e.code };
    if (e instanceof ZodError) return { error: "invalid_input" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: true };
}

export async function personalAction(_: FormState, f: FormData) {
  return run((tx, u) => cl.updatePersonal(tx, u, { dateOfBirth: s(f, "dateOfBirth"), countryOfResidence: s(f, "countryOfResidence"), maritalStatus: s(f, "maritalStatus") as "single", occupation: s(f, "occupation") }));
}
export async function nationalityAction(_: FormState, f: FormData) {
  return run((tx, u) => cl.addNationality(tx, u, { countryCode: s(f, "countryCode"), acquiredBy: s(f, "acquiredBy") as "birth", passportNumber: s(f, "passportNumber"), passportExpiry: s(f, "passportExpiry"), isPrimary: f.get("isPrimary") === "on" }));
}
export async function addressAction(_: FormState, f: FormData) {
  return run((tx, u) => cl.addAddress(tx, u, { kind: s(f, "kind") as "residential", line1: s(f, "line1"), line2: s(f, "line2"), city: s(f, "city"), region: s(f, "region"), postalCode: s(f, "postalCode"), countryCode: s(f, "countryCode"), validFrom: s(f, "validFrom"), validTo: s(f, "validTo") }));
}
export async function dependantAction(_: FormState, f: FormData) {
  return run((tx, u) => cl.addDependant(tx, u, { relationship: s(f, "relationship") as "child", givenName: s(f, "givenName"), familyName: s(f, "familyName"), dateOfBirth: s(f, "dateOfBirth"), nationalityCode: s(f, "nationalityCode") }));
}
export async function removeRecordAction(f: FormData) {
  const kind = s(f, "kind");
  if (kind === "nationality" || kind === "address" || kind === "dependant") await run((tx, u) => cl.removeRecord(tx, u, kind, s(f, "id")));
}
export async function consentAction(f: FormData) {
  const type = s(f, "type") as cl.OptionalConsent;
  const ip = await clientIp();
  await run((tx, u) => cl.setConsent(tx, u, type, s(f, "give") === "1", { locale: s(f, "locale") || "fa", ip }));
}
export async function dataRequestAction(_: FormState, f: FormData) {
  return run((tx, u) => dr.fileRequest(tx, u, { type: s(f, "type") as dr.RequestType, details: s(f, "details") }));
}
