/**
 * Creates or updates a staff account and grants roles. Password is read from the STAFF_PASSWORD env var
 * (never from argv, so it doesn't land in shell history).
 *   STAFF_PASSWORD='...' DATABASE_MIGRATION_URL=... npx tsx scripts/create-user.ts admin@example.com super_admin
 */
import postgres from "postgres";
import { hashPassword, validatePasswordStrength } from "../src/modules/identity/password";
import { isRoleKey } from "../src/lib/rbac/roles";

const [email, ...roleArgs] = process.argv.slice(2);
const password = process.env.STAFF_PASSWORD ?? "";
if (!email || roleArgs.length === 0) throw new Error("usage: create-user.ts <email> <role> [role...]");
const bad = roleArgs.filter((r) => !isRoleKey(r));
if (bad.length) throw new Error(`unknown roles: ${bad.join(", ")}`);
const weak = validatePasswordStrength(password);
if (weak) throw new Error(`STAFF_PASSWORD rejected: ${weak}`);

const sql = postgres(process.env.DATABASE_MIGRATION_URL!, { max: 1, onnotice: () => {} });
const hash = await hashPassword(password);
await sql.begin(async (tx) => {
  const [u] = await tx`insert into users (email, password_hash, status, email_verified_at) values (${email.toLowerCase()}, ${hash}, 'active', now())
                       on conflict (lower(email)) do update set password_hash = excluded.password_hash returning id`;
  for (const r of roleArgs) {
    await tx`insert into user_roles (user_id, role_id) select ${u!.id}, id from roles where key = ${r}
             and not exists (select 1 from user_roles ur join roles ro on ro.id = ur.role_id where ur.user_id = ${u!.id} and ro.key = ${r})`;
  }
  await tx`insert into profiles (user_id) values (${u!.id}) on conflict (user_id) do nothing`;
  await tx`insert into audit_logs (action, entity_type, entity_id, row_hash, after) values ('user.staff.provisioned', 'user', ${u!.id}, '', ${sql.json({ roles: roleArgs })})`;
});
console.log(`Staff user ready: ${email} (${roleArgs.join(", ")})`);
await sql.end();
