import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { serverEnv } from "@/lib/env/server";

/**
 * Connection as the restricted `gi_app` role. Every query that touches tenant data MUST go through
 * `withRequestContext` (src/db/context.ts) so that Postgres row-level security can see who is asking.
 */
const sql = postgres(serverEnv().DATABASE_URL, { max: 10, prepare: true });
export const db = drizzle(sql, { schema });
export type Db = typeof db;
