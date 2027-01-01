"use server";
import { siteSettings } from "@/lib/server/site-config";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { withRequestContext } from "@/db/context";
import type { FormState } from "@/components/forms/action-form";
import { rateLimit } from "@/lib/rate-limit";
import { appUrl } from "@/lib/seo";
import { sendMail } from "@/lib/server/mailer";
import { clientIp, currentPrincipal, sessionPrincipal } from "@/lib/server/session";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import * as acc from "@/modules/identity/accounts";
import * as adm from "@/modules/identity/admin";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const loc = (f: FormData) => (/^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa");

function toState(e: unknown): FormState {
  if (e instanceof acc.AccountError || e instanceof adm.AdminError) return { error: e.code };
  if (e instanceof ZodError) return { error: "invalid_input" };
  throw e;
}

async function limited(key: string, max: number, windowMin: number) {
  const ip = (await clientIp()) ?? "unknown";
  return !rateLimit(`${key}:${ip}`, max, windowMin * 60_000).allowed;
}

async function mail(locale: string, to: string, key: "verify" | "reset" | "exists", link: string) {
  const t = await getTranslations({ locale, namespace: "emails" });
  await sendMail(db, { to, templateKey: `auth.${key}`, subject: t(`${key}.subject`), text: t(`${key}.body`, { link }) });
}

// ---------- Public account flows ----------

export async function registerAction(_: FormState, f: FormData): Promise<FormState> {
  if (await limited("register", 5, 60)) return { error: "rate_limited" };
  if (!(await siteSettings())["public.registration_enabled"]) return { error: "invalid_state" };
  const locale = loc(f);
  const ip = await clientIp();
  const email = s(f, "email").trim().toLowerCase();
  try {
    const r = await withRequestContext(db, { userId: null, roles: [] }, (tx) =>
      acc.registerUser(tx as never, {
        email, password: s(f, "password"), givenName: s(f, "givenName"), familyName: s(f, "familyName"),
        locale, privacyConsent: (f.get("privacy") === "on") as true,
      }, { ip }),
    );
    if (r.created || r.status === "pending_verification") {
      const token = await acc.issueToken(db, r.userId, "email_verify");
      await mail(locale, email, "verify", `${appUrl()}/${locale}/verify-email?token=${token}`);
    } else {
      // Same visible result as a new registration; the owner is told someone tried to sign up with their address.
      await mail(locale, email, "exists", `${appUrl()}/${locale}/forgot-password`);
    }
    return { done: true };
  } catch (e) {
    return toState(e);
  }
}

export async function verifyEmailAction(_: FormState, f: FormData): Promise<FormState> {
  try {
    await acc.verifyEmail(db, s(f, "token"));
  } catch (e) {
    return toState(e);
  }
  redirect(`/${loc(f)}/login?verified=1`);
}

export async function forgotPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  if (await limited("forgot", 5, 60)) return { error: "rate_limited" };
  const locale = loc(f);
  const email = s(f, "email").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || email.length > 320) return { error: "invalid_input" };
  const u = await acc.findAccountForEmail(db, email);
  if (u && (u.status === "active" || u.status === "pending_verification")) {
    const token = await acc.issueToken(db, u.id, "password_reset");
    await mail(locale, u.email, "reset", `${appUrl()}/${locale}/reset-password?token=${token}`);
  }
  return { done: true };
}

export async function resetPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  if (s(f, "password") !== s(f, "confirm")) return { error: "mismatch" };
  try {
    await acc.resetPassword(db, s(f, "token"), s(f, "password"));
  } catch (e) {
    return toState(e);
  }
  redirect(`/${loc(f)}/login?reset=1`);
}

export async function mfaLoginAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await sessionPrincipal();
  const locale = loc(f);
  if (!p) redirect(`/${locale}/login`);
  if (await limited(`mfa:${p.userId}`, 10, 15)) return { error: "rate_limited" };
  try {
    await acc.passMfa(db, p.userId, p.sessionId, s(f, "code"));
  } catch (e) {
    return toState(e);
  }
  redirect(p.roles.some((r) => STAFF_ROLES.includes(r)) ? `/${locale}/admin` : `/${locale}/account`);
}

// ---------- Signed-in account ----------

async function me() {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  return p;
}

export async function profileAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  try {
    await acc.updateProfile(db, p.userId, { givenName: s(f, "givenName"), familyName: s(f, "familyName"), preferredLocale: s(f, "preferredLocale") as "fa" });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/", "layout");
  return { done: true };
}

export async function changePasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  if (s(f, "password") !== s(f, "confirm")) return { error: "mismatch" };
  try {
    await acc.changePassword(db, p.userId, p.sessionId, s(f, "current"), s(f, "password"));
  } catch (e) {
    return toState(e);
  }
  return { done: true };
}

export async function revokeSessionAction(f: FormData) {
  const p = await me();
  const id = s(f, "id");
  if (id !== p.sessionId) await acc.revokeOwnSession(db, p.userId, id);
  revalidatePath("/", "layout");
  redirect(`/${loc(f)}/account`);
}

export async function startMfaAction(f: FormData) {
  const p = await me();
  try {
    await acc.beginMfaSetup(db, p.userId);
  } catch (e) {
    if (!(e instanceof acc.AccountError)) throw e;
  }
  redirect(`/${loc(f)}/account/security`);
}

export async function confirmMfaAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  try {
    const codes = await acc.confirmMfaSetup(db, p.userId, p.sessionId, s(f, "code"));
    return { done: true, data: codes };
  } catch (e) {
    return toState(e);
  }
}

export async function disableMfaAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  try {
    await acc.disableMfa(db, p.userId, s(f, "password"));
  } catch (e) {
    return toState(e);
  }
  redirect(`/${loc(f)}/account/security`);
}

export async function recoveryCodesAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  try {
    return { done: true, data: await acc.regenerateRecoveryCodes(db, p.userId, s(f, "password")) };
  } catch (e) {
    return toState(e);
  }
}

export async function registerOrganisationAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await me();
  try {
    await withRequestContext(db, { userId: p.userId, roles: p.roles }, (tx) =>
      adm.registerOrganisation(tx as never, p.userId, {
        type: s(f, "type") as "employer", legalName: s(f, "legalName"), tradingName: s(f, "tradingName"),
        registrationNumber: s(f, "registrationNumber"), countryCode: s(f, "countryCode"),
      }),
    );
  } catch (e) {
    return toState(e);
  }
  redirect(`/${loc(f)}/account/organisation?ok=1`);
}
