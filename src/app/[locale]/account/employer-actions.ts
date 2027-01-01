"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { ZodError } from "zod";
import type { FormState } from "@/components/forms/action-form";
import { db } from "@/db/client";
import { appUrl } from "@/lib/seo";
import { asCurrentUser } from "@/lib/server/db-context";
import { sendMail } from "@/lib/server/mailer";
import { currentPrincipal } from "@/lib/server/session";
import * as em from "@/modules/employer/service";
import type { DbLike } from "@/modules/identity/types";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const loc = (f: FormData) => (/^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa");

/** Runs an employer operation as the signed-in user (row-level security applies) and maps known errors. */
async function run(op: (tx: DbLike, userId: string) => Promise<unknown>): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  try {
    await asCurrentUser((tx) => op(tx, p.userId));
  } catch (e) {
    const mapped = e instanceof em.EmployerError ? e : em.mapDbError(e);
    if (mapped) return { error: mapped.code };
    if (e instanceof ZodError) return { error: "invalid_input" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: true };
}

export async function inviteAction(_: FormState, f: FormData) {
  const locale = loc(f);
  let sent: Awaited<ReturnType<typeof em.invite>> | null = null;
  const r = await run(async (tx, u) => { sent = await em.invite(tx, u, s(f, "orgId"), { email: s(f, "email"), role: s(f, "role") as "employee" }); });
  if (r.done && sent) {
    const inv = sent as Awaited<ReturnType<typeof em.invite>>;
    const t = await getTranslations({ locale, namespace: "employer.mail" });
    await sendMail(db, { to: inv.email, templateKey: "org.invite", subject: t("subject", { org: inv.orgName }), text: t("body", { org: inv.orgName, link: `${appUrl()}/${locale}/account/organisation` }) });
  }
  return r;
}
export async function revokeInvitationAction(_: FormState, f: FormData) {
  return run((tx, u) => em.revokeInvitation(tx, u, s(f, "orgId"), s(f, "id")));
}
export async function changeRoleAction(_: FormState, f: FormData) {
  return run((tx, u) => em.changeMemberRole(tx, u, s(f, "orgId"), s(f, "memberId"), s(f, "role")));
}
export async function removeMemberAction(_: FormState, f: FormData) {
  return run((tx, u) => em.removeMember(tx, u, s(f, "orgId"), s(f, "memberId")));
}
export async function addPermitAction(_: FormState, f: FormData) {
  return run((tx, u) => em.addPermit(tx, u, s(f, "orgId"), { memberId: s(f, "memberId"), permitType: s(f, "permitType") as "visa", countryCode: s(f, "countryCode"), expiresOn: s(f, "expiresOn"), note: s(f, "note") }));
}
export async function deletePermitAction(_: FormState, f: FormData) {
  return run((tx, u) => em.deletePermit(tx, u, s(f, "orgId"), s(f, "id")));
}
export async function acceptInvitationAction(_: FormState, f: FormData) {
  return run((tx, u) => em.acceptInvitation(tx, u, s(f, "id")));
}
export async function consentAction(_: FormState, f: FormData) {
  return run((tx, u) => em.setSharingConsent(tx, u, s(f, "memberId"), s(f, "consent") === "1"));
}
export async function leaveAction(_: FormState, f: FormData) {
  return run((tx, u) => em.leaveOrganisation(tx, u, s(f, "memberId")));
}
export async function markReadAction(_: FormState) {
  return run((tx, u) => em.markAllRead(tx, u));
}
