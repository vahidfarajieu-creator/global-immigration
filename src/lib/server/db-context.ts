import "server-only";
import { db } from "@/db/client";
import { withRequestContext } from "@/db/context";
import type { DbLike } from "@/modules/identity/types";
import { requestContext } from "./session";

/** Run DB work as the current visitor/user, under row-level security. */
export async function asCurrentUser<T>(fn: (tx: DbLike) => Promise<T>): Promise<T> {
  return withRequestContext(db, await requestContext(), (tx) => fn(tx as unknown as DbLike));
}

/** Public, anonymous reads (published content, countries). */
export async function asPublic<T>(fn: (tx: DbLike) => Promise<T>): Promise<T> {
  return withRequestContext(db, { userId: null, roles: [] }, (tx) => fn(tx as unknown as DbLike));
}
