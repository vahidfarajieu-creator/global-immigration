/**
 * Saves the researched country drafts (src/data/country-drafts) as UNVERIFIED drafts. It never verifies or publishes.
 * Runs with the application role as the given staff member (row-level security stays on), who becomes the author.
 * The author can't approve their own work, so use a different account from the person who will review it.
 *   DATABASE_URL=... npx tsx scripts/load-country-drafts.ts drafts@example.com          → all countries
 *   DATABASE_URL=... npx tsx scripts/load-country-drafts.ts drafts@example.com DE FR    → only these
 * Create the author first: STAFF_PASSWORD='...' npx tsx scripts/create-user.ts drafts@example.com platform_admin
 */
import postgres from "postgres";
import { eq, sql as raw } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { withRequestContext } from "../src/db/context";
import { isRoleKey, type RoleKey } from "../src/lib/rbac/roles";
import { COUNTRY_DRAFTS } from "../src/data/country-drafts";
import { loadCountryDraft } from "../src/modules/intelligence/draft-loader";

const [email, ...isos] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
if (!email) throw new Error("usage: load-country-drafts.ts <author-email> [ISO...]");
const wanted = isos.map((i) => i.toUpperCase());
const unknown = wanted.filter((i) => !COUNTRY_DRAFTS.some((d) => d.iso === i));
if (unknown.length) throw new Error(`no draft for: ${unknown.join(", ")}`);

const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });
try {
  const author = await withRequestContext(db, { userId: null, roles: ["platform_admin"] }, async (tx) => {
    const rows = await tx
      .select({ id: schema.users.id, role: schema.roles.key })
      .from(schema.users)
      .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
      .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
      .where(raw`lower(${schema.users.email}) = ${email.toLowerCase()} and ${schema.users.status} = 'active'`);
    return rows.length ? { userId: rows[0]!.id, roles: rows.map((r) => r.role).filter(isRoleKey) as RoleKey[] } : null;
  });
  if (!author) throw new Error(`no active staff account: ${email}`);
  for (const draft of COUNTRY_DRAFTS.filter((d) => !wanted.length || wanted.includes(d.iso))) {
    const r = await withRequestContext(db, author, (tx) => loadCountryDraft(tx as never, author, draft)); // one transaction per country
    console.log(`${r.iso}: summary ${r.summary}, ${r.submitted.length} routes sent to review, ${r.leftAsDraft.length} left as draft with open points, ${r.skipped.length} already there`);
  }
  console.log("Done. Nothing was verified or published.");
} finally {
  await client.end();
}
