import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { serverEnv } from "@/lib/env/server";

/**
 * Connection as the restricted `gi_app` role. Every query that touches tenant data MUST go through
 * `withRequestContext` (src/db/context.ts) so that Postgres row-level security can see who is asking.
 * Created lazily so `next build` does not need database credentials.
 */
function create() {
  const sql = postgres(serverEnv().DATABASE_URL, { max: 10, prepare: true, onnotice: () => {} });
  return drizzle(sql, { schema });
}
export type Db = ReturnType<typeof create>;

const g = globalThis as unknown as { __giDb?: Db };
export const db: Db = new Proxy({} as Db, {
  get(_, prop) {
    g.__giDb ??= create(); // one pool per process, also across dev hot reloads
    return Reflect.get(g.__giDb, prop, g.__giDb);
  },
});
