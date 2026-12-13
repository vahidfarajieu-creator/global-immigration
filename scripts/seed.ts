/**
 * Idempotent reference-data seed: roles, permissions, role→permission links, currencies, country structure.
 * Contains NO legal content, NO sample clients and NO testimonials.
 * Run with the owner connection: DATABASE_MIGRATION_URL=... npm run db:seed
 */
import postgres from "postgres";
import { ROLE_KEYS, STAFF_ROLES } from "../src/lib/rbac/roles";
import { PERMISSIONS, ROLE_PERMISSIONS } from "../src/lib/rbac/permissions";
import { COUNTRY_SEED, CURRENCY_SEED } from "../src/data/countries.seed";

const url = process.env.DATABASE_MIGRATION_URL;
if (!url) throw new Error("DATABASE_MIGRATION_URL is required");
const sql = postgres(url, { max: 1, onnotice: () => {} });

await sql.begin(async (tx) => {
  for (const key of ROLE_KEYS) {
    await tx`insert into roles (key, name, is_staff) values (${key}, ${key.replace(/_/g, " ")}, ${STAFF_ROLES.includes(key)})
             on conflict (key) do update set is_staff = excluded.is_staff`;
  }
  for (const key of PERMISSIONS) await tx`insert into permissions (key) values (${key}) on conflict (key) do nothing`;
  // Role→permission links mirror src/lib/rbac/permissions.ts exactly (stale links removed).
  await tx`delete from role_permissions`;
  for (const role of ROLE_KEYS) {
    for (const perm of ROLE_PERMISSIONS[role]) {
      await tx`insert into role_permissions (role_id, permission_id)
               select r.id, p.id from roles r, permissions p where r.key = ${role} and p.key = ${perm}`;
    }
  }
  for (const [code, minor] of CURRENCY_SEED) {
    await tx`insert into currencies (code, name, minor_units) values (${code}, ${sql.json({ en: code })}, ${minor}) on conflict (code) do nothing`;
  }
  let order = 0;
  for (const c of COUNTRY_SEED) {
    await tx`insert into countries (iso_code, region, default_currency, sort_order) values (${c.iso}, ${c.region}, ${c.currency}, ${order++})
             on conflict (iso_code) do nothing`;
  }
});
const [row] = await sql`select count(*)::int as n from countries`;
const n = row?.n as number;
console.log(`Seed complete: ${ROLE_KEYS.length} roles, ${PERMISSIONS.length} permissions, ${n} countries`);
await sql.end();
