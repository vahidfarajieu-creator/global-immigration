import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { resolveSession, type SessionPrincipal } from "@/modules/identity/auth";
import type { RequestContext } from "@/db/context";
import { can, type Permission } from "@/lib/rbac/permissions";

export const SESSION_COOKIE = "__Host-gi_session";
export const SESSION_COOKIE_DEV = "gi_session";

export function sessionCookieName() {
  // __Host- prefix requires Secure, which needs HTTPS (production/staging).
  return process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https://") ? SESSION_COOKIE : SESSION_COOKIE_DEV;
}

/** The session as stored, even if two-step sign-in is still outstanding. Only for the code-entry page. */
export const sessionPrincipal = cache(async (): Promise<SessionPrincipal | null> => {
  const token = (await cookies()).get(sessionCookieName())?.value;
  return resolveSession(db, token);
});

/**
 * The signed-in user, resolved once per request. Roles come from the database, never from client input.
 * A session whose user has two-step sign-in turned on counts as signed in only after the code was entered.
 */
export const currentPrincipal = cache(async (): Promise<SessionPrincipal | null> => {
  const p = await sessionPrincipal();
  if (!p) return null;
  if (p.mfaEnabled && !p.mfaPassed) return null;
  return p;
});

export function staffMfaRequired() {
  return process.env.STAFF_MFA_REQUIRED !== "false";
}

/** Roles that see other people's files: staff and verified immigration professionals. */
async function mfaRoles() {
  const { STAFF_ROLES } = await import("@/lib/rbac/roles");
  return [...STAFF_ROLES, "immigration_professional"];
}

async function enforceStaffMfa(p: SessionPrincipal, locale: string) {
  const roles = await mfaRoles();
  if (staffMfaRequired() && !p.mfaEnabled && p.roles.some((r) => roles.includes(r))) redirect(`/${locale}/account/security?required=1`);
}

/** For account pages: any signed-in user. */
export async function requireUser(locale: string): Promise<SessionPrincipal> {
  const p = await currentPrincipal();
  if (!p) {
    const pending = await sessionPrincipal();
    redirect(pending ? `/${locale}/login/mfa` : `/${locale}/login`);
  }
  return p;
}

export async function requestContext(): Promise<RequestContext> {
  const p = await currentPrincipal();
  return p ? { userId: p.userId, roles: p.roles } : { userId: null, roles: [] };
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  // Nginx sets X-Real-IP; X-Forwarded-For is only trusted for its first hop behind our proxy.
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

/** For server components/actions: redirect to login if signed out, 403 page unless they hold one of the permissions. */
export async function requirePermission(locale: string, ...anyOf: [Permission, ...Permission[]]): Promise<SessionPrincipal> {
  const p = await requireUser(locale);
  if (!anyOf.some((x) => can(p.roles, x))) redirect(`/${locale}/forbidden`);
  await enforceStaffMfa(p, locale);
  return p;
}

/**
 * Layouts and pages render in parallel in the App Router, so every admin page must check access itself;
 * the admin layout check alone is not sufficient.
 */
export async function requireStaff(locale: string): Promise<SessionPrincipal> {
  const p = await requireUser(locale);
  const { STAFF_ROLES } = await import("@/lib/rbac/roles");
  if (!p.roles.some((r) => STAFF_ROLES.includes(r))) redirect(`/${locale}/forbidden`);
  await enforceStaffMfa(p, locale);
  return p;
}

/** For staff and professional server actions: the signed-in user, refused when required two-step sign-in is not set up. */
export async function staffActionPrincipal(): Promise<SessionPrincipal> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  const roles = await mfaRoles();
  if (staffMfaRequired() && !p.mfaEnabled && p.roles.some((r) => roles.includes(r))) throw new Error("mfa_setup_required");
  return p;
}

/** Case pages: staff who work cases, and verified professionals (row-level security limits both to what they may see). */
export async function requireCaseWorker(locale: string): Promise<SessionPrincipal> {
  const p = await requireUser(locale);
  if (!can(p.roles, "case:read:any") && !can(p.roles, "case:read:assigned")) redirect(`/${locale}/forbidden`);
  await enforceStaffMfa(p, locale);
  return p;
}
