/**
 * Scheduled job (e.g. daily cron): checks official source pages for changes.
 * Runs as a compliance service identity under RLS.
 *   DATABASE_URL=... MONITOR_USER_ID=<uuid of a compliance_admin service account> npx tsx scripts/check-sources.ts
 */
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { withRequestContext } from "../src/db/context";
import { checkSources, httpFetcher } from "../src/modules/intelligence/source-monitor";

const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
const db = drizzle(sql, { schema });
const userId = process.env.MONITOR_USER_ID ?? null;
const result = await withRequestContext(db, { userId, roles: ["compliance_admin"] }, (tx) => checkSources(tx as never, httpFetcher));
console.log(JSON.stringify(result));
await sql.end();
