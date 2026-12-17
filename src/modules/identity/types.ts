import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/db/schema";

/** Any Drizzle database or transaction over our schema. Services accept this so they can be tested against a test DB. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DbLike = PgDatabase<PgQueryResultHKT, typeof schema, any>;
