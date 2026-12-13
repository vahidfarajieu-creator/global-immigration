import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "@/db/schema";

export const ownerUrl = process.env.TEST_DATABASE_MIGRATION_URL;
export const appUrl = process.env.TEST_DATABASE_URL;
export const hasDb = Boolean(ownerUrl && appUrl);

/** Drops and re-creates the public schema, then applies all migrations. Test DB only. */
export async function resetDatabase() {
  const owner = postgres(ownerUrl!, { max: 1, onnotice: () => {} });
  await owner.unsafe("drop schema if exists drizzle cascade; drop schema public cascade; create schema public; grant usage on schema public to gi_app;");
  await migrate(drizzle(owner), { migrationsFolder: "./drizzle" });
  return owner;
}

export function appDb() {
  const client = postgres(appUrl!, { max: 2, onnotice: () => {} });
  return { client, db: drizzle(client, { schema }) };
}

export async function seedRoles(owner: postgres.Sql) {
  const keys = ["super_admin", "platform_admin", "compliance_admin", "content_editor", "immigration_professional", "caseworker", "finance_manager", "employer_admin", "client"];
  for (const k of keys) await owner`insert into roles (key, name) values (${k}, ${k}) on conflict do nothing`;
}

export async function createUser(owner: postgres.Sql, id: string, email: string, role?: string, extra: { passwordHash?: string; status?: string } = {}) {
  await owner`insert into users (id, email, status, password_hash) values (${id}, ${email}, ${extra.status ?? "active"}, ${extra.passwordHash ?? null})`;
  if (role) await owner`insert into user_roles (user_id, role_id) select ${id}, id from roles where key = ${role}`;
}

/** Drizzle wraps driver errors; the Postgres message is on `cause`. */
export function pgError(re: RegExp) {
  return (e: unknown) => {
    const err = e as { message?: string; cause?: { message?: string } };
    return re.test(`${err.message ?? ""} ${err.cause?.message ?? ""}`);
  };
}
