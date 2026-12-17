"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { authenticate, createSession, resolveSession, revokeSession } from "@/modules/identity/auth";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, sessionCookieName } from "@/lib/server/session";
import { headers } from "next/headers";

export type LoginState = { error?: "invalid_credentials" | "locked" | "inactive" | "unverified" | "rate_limited" | "invalid_input" };

const input = z.object({ email: z.email().max(320), password: z.string().min(1).max(256), locale: z.string().max(10) });

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = input.safeParse({ email: form.get("email"), password: form.get("password"), locale: form.get("locale") });
  if (!parsed.success) return { error: "invalid_input" };
  const ip = await clientIp();
  const rl = rateLimit(`login:${ip ?? "unknown"}`, 10, 15 * 60_000);
  if (!rl.allowed) return { error: "rate_limited" };

  const result = await authenticate(db, parsed.data.email, parsed.data.password);
  if (!result.ok) {
    await writeAudit(db, { actorId: null, action: "auth.login.failed", entityType: "user", ipAddress: ip, after: { reason: result.reason } });
    return { error: result.reason };
  }
  const { token, expiresAt } = await createSession(db, result.userId, { ip, userAgent: (await headers()).get("user-agent") });
  await writeAudit(db, { actorId: result.userId, action: "auth.login.succeeded", entityType: "user", entityId: result.userId, ipAddress: ip });
  (await cookies()).set(sessionCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  const locale = /^[a-z]{2}$/.test(parsed.data.locale) ? parsed.data.locale : "fa";
  const p = await resolveSession(db, token);
  if (p?.mfaEnabled) redirect(`/${locale}/login/mfa`);
  redirect(p && p.roles.some((r) => STAFF_ROLES.includes(r)) ? `/${locale}/admin` : `/${locale}/account`);
}

export async function logoutAction(form: FormData) {
  const jar = await cookies();
  const token = jar.get(sessionCookieName())?.value;
  if (token) await revokeSession(db, token);
  jar.delete(sessionCookieName());
  const locale = String(form.get("locale") ?? "fa");
  redirect(`/${/^[a-z]{2}$/.test(locale) ? locale : "fa"}`);
}
