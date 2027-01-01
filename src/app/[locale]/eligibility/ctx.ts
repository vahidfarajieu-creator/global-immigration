import "server-only";
import { cookies } from "next/headers";
import { db } from "@/db/client";
import { withRequestContext } from "@/db/context";
import { currentPrincipal } from "@/lib/server/session";
import { hashToken, newAnonToken } from "@/modules/eligibility/service";
import type { DbLike } from "@/modules/identity/types";

export const ANON_COOKIE = "gi_check";

/** Runs DB work as the visitor, including the hashed anonymous-check cookie so RLS lets them read their own checks. */
export async function asVisitor<T>(fn: (tx: DbLike, who: { userId: string | null; anonTokenHash: string | null }) => Promise<T>, create = false): Promise<T> {
  const p = await currentPrincipal();
  const jar = await cookies();
  let token = jar.get(ANON_COOKIE)?.value ?? null;
  if (!token && create && !p) {
    token = newAnonToken();
    jar.set(ANON_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  const anonTokenHash = token ? hashToken(token) : null;
  const who = { userId: p?.userId ?? null, anonTokenHash: p ? null : anonTokenHash };
  return withRequestContext(db, { userId: who.userId, roles: p?.roles ?? [], anonTokenHash }, (tx) => fn(tx as unknown as DbLike, who));
}
