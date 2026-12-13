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

/** Resolved once per request. Roles come from the database, never from client input. */
export const currentPrincipal = cache(async (): Promise<SessionPrincipal | null> => {
  const token = (await cookies()).get(sessionCookieName())?.value;
  return resolveSession(db, token);
});

export async function requestContext(): Promise<RequestContext> {
  const p = await currentPrincipal();
  return p ? { userId: p.userId, roles: p.roles } : { userId: null, roles: [] };
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  // Nginx sets X-Real-IP; X-Forwarded-For is only trusted for its first hop behind our proxy.
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

/** For server components/actions: redirect to login if signed out, 403 page if permission missing. */
export async function requirePermission(locale: string, permission: Permission): Promise<SessionPrincipal> {
  const p = await currentPrincipal();
  if (!p) redirect(`/${locale}/login`);
  if (!can(p.roles, permission)) redirect(`/${locale}/forbidden`);
  return p;
}

/**
 * Layouts and pages render in parallel in the App Router, so every admin page must check access itself;
 * the admin layout check alone is not sufficient.
 */
export async function requireStaff(locale: string): Promise<SessionPrincipal> {
  const p = await currentPrincipal();
  if (!p) redirect(`/${locale}/login`);
  const { STAFF_ROLES } = await import("@/lib/rbac/roles");
  if (!p.roles.some((r) => STAFF_ROLES.includes(r))) redirect(`/${locale}/forbidden`);
  return p;
}
