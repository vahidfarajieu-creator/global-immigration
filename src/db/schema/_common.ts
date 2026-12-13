import { timestamp, uuid } from "drizzle-orm/pg-core";

/** Primary key: UUID generated in Postgres (gen_random_uuid, pgcrypto/PG13+). */
export const id = () => uuid("id").primaryKey().defaultRandom();

/** Standard audit timestamps. `updated_at` is maintained by a DB trigger (see sql/0001_functions.sql). */
export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** Soft delete marker. Hard deletion is performed only by retention jobs, never by request handlers. */
export const softDelete = {
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};
