import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { RoleKey } from "@/lib/rbac/roles";

export interface RequestContext {
  userId: string | null;
  roles: readonly RoleKey[];
  /** SHA-256 of the anonymous assessment cookie, for not-logged-in eligibility checks. */
  anonTokenHash?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in a transaction with transaction-local settings that the RLS policies read
 * (app_user_id(), app_has_role()). Settings vanish at COMMIT/ROLLBACK, so pooled connections
 * can never leak one user's identity into another request.
 */
export async function withRequestContext<TDb extends PgDatabase<PgQueryResultHKT, any, any>, T>(
  db: TDb,
  ctx: RequestContext,
  fn: (tx: Parameters<Parameters<TDb["transaction"]>[0]>[0]) => Promise<T>,
): Promise<T> {
  if (ctx.userId !== null && !UUID_RE.test(ctx.userId)) throw new Error("Invalid user id in request context");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select
      set_config('app.user_id', ${ctx.userId ?? ""}, true),
      set_config('app.roles', ${ctx.roles.join(",")}, true),
      set_config('app.anon_token_hash', ${ctx.anonTokenHash ?? ""}, true)`);
    return fn(tx as never);
  });
}
