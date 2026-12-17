/**
 * Proves isolation at the DATABASE level (RLS), independent of application checks.
 * Requires TEST_DATABASE_MIGRATION_URL (owner) and TEST_DATABASE_URL (gi_app role) on an empty test DB.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sql } from "drizzle-orm";
import { withRequestContext } from "@/db/context";
import * as schema from "@/db/schema";

const ownerUrl = process.env.TEST_DATABASE_MIGRATION_URL;
const appUrl = process.env.TEST_DATABASE_URL;
const d = ownerUrl && appUrl ? describe : describe.skip;

const ID = {
  alice: "00000000-0000-4000-8000-00000000000a",
  bob: "00000000-0000-4000-8000-00000000000b",
  carol: "00000000-0000-4000-8000-00000000000c", // employee of Acme, has NOT consented
  pro: "00000000-0000-4000-8000-0000000000f1",
  hr: "00000000-0000-4000-8000-0000000000e1",
  author: "00000000-0000-4000-8000-0000000000d1",
  org: "00000000-0000-4000-8000-0000000000aa",
  cAlice: "10000000-0000-4000-8000-00000000000a",
  cBob: "10000000-0000-4000-8000-00000000000b",
  cCarol: "10000000-0000-4000-8000-00000000000c",
  country: "20000000-0000-4000-8000-000000000001",
  caseAlice: "30000000-0000-4000-8000-00000000000a",
  caseBob: "30000000-0000-4000-8000-00000000000b",
  caseCarol: "30000000-0000-4000-8000-00000000000c",
};

let owner: postgres.Sql;
let app: postgres.Sql;
let db: ReturnType<typeof drizzle<typeof schema>>;

/** Drizzle wraps driver errors; the Postgres message is on `cause`. */
function pgError(re: RegExp) {
  return (e: unknown) => {
    const err = e as { message?: string; cause?: { message?: string } };
    return re.test(`${err.message ?? ""} ${err.cause?.message ?? ""}`);
  };
}

async function count(ctx: Parameters<typeof withRequestContext>[1], table: string) {
  return withRequestContext(db, ctx, async (tx) => {
    const r = await tx.execute(sql.raw(`select count(*)::int as n from ${table}`));
    return (r as unknown as { n: number }[])[0]!.n;
  });
}

d("row-level security: tenant isolation", () => {
  beforeAll(async () => {
    owner = postgres(ownerUrl!, { max: 1, onnotice: () => {} });
    await owner.unsafe("drop schema if exists drizzle cascade; drop schema public cascade; create schema public; grant usage on schema public to gi_app;");
    await migrate(drizzle(owner), { migrationsFolder: "./drizzle" });
    const users = ["alice", "bob", "carol", "pro", "hr", "author"] as const;
    for (const u of users) await owner`insert into users (id, email, status) values (${ID[u]}, ${u + "@example.test"}, 'active')`;
    await owner`insert into organisations (id, type, legal_name, country_code, status) values (${ID.org}, 'employer', 'Acme Synthetic Ltd', 'DE', 'verified')`;
    await owner`insert into organisation_members (organisation_id, user_id, member_role) values (${ID.org}, ${ID.hr}, 'hr_admin')`;
    await owner`insert into organisation_members (organisation_id, user_id, member_role, employee_sharing_consent_at) values (${ID.org}, ${ID.bob}, 'employee', now())`;
    await owner`insert into organisation_members (organisation_id, user_id, member_role) values (${ID.org}, ${ID.carol}, 'employee')`;
    await owner`insert into clients (id, user_id) values (${ID.cAlice}, ${ID.alice})`;
    await owner`insert into clients (id, user_id, sponsoring_organisation_id) values (${ID.cBob}, ${ID.bob}, ${ID.org})`;
    await owner`insert into clients (id, user_id, sponsoring_organisation_id) values (${ID.cCarol}, ${ID.carol}, ${ID.org})`;
    await owner`insert into countries (id, iso_code, region, default_currency) values (${ID.country}, 'CA', 'north_america', 'CAD')`;
    await owner`insert into cases (id, reference, client_id, destination_country_id) values (${ID.caseAlice}, 'GI-A', ${ID.cAlice}, ${ID.country})`;
    await owner`insert into cases (id, reference, client_id, organisation_id, destination_country_id) values (${ID.caseBob}, 'GI-B', ${ID.cBob}, ${ID.org}, ${ID.country})`;
    await owner`insert into cases (id, reference, client_id, organisation_id, destination_country_id) values (${ID.caseCarol}, 'GI-C', ${ID.cCarol}, ${ID.org}, ${ID.country})`;
    await owner`insert into case_assignments (case_id, user_id, assignment_role) values (${ID.caseAlice}, ${ID.pro}, 'lead')`;
    await owner`insert into case_notes (case_id, author_id, body, is_internal) values (${ID.caseAlice}, ${ID.pro}, 'internal', true), (${ID.caseAlice}, ${ID.pro}, 'shared', false)`;
    await owner`insert into documents (owner_client_id, case_id, document_type, title, uploaded_by) values (${ID.cAlice}, ${ID.caseAlice}, 'passport', 'Passport', ${ID.alice})`;
    await owner`insert into documents (owner_client_id, case_id, organisation_id, document_type, title, uploaded_by) values (${ID.cCarol}, ${ID.caseCarol}, ${ID.org}, 'passport', 'Passport', ${ID.carol})`;

    app = postgres(appUrl!, { max: 2, onnotice: () => {} });
    db = drizzle(app, { schema });
  });

  afterAll(async () => {
    await app?.end();
    await owner?.end();
  });

  it("anonymous requests see no client data", async () => {
    expect(await count({ userId: null, roles: [] }, "clients")).toBe(0);
    expect(await count({ userId: null, roles: [] }, "cases")).toBe(0);
  });

  it("a client sees only their own client record, cases and documents", async () => {
    const ctx = { userId: ID.alice, roles: ["client"] as const };
    expect(await count(ctx, "clients")).toBe(1);
    expect(await count(ctx, "cases")).toBe(1);
    expect(await count(ctx, "documents")).toBe(1);
  });

  it("a client cannot see internal case notes, only shared ones", async () => {
    expect(await count({ userId: ID.alice, roles: ["client"] }, "case_notes")).toBe(1);
  });

  it("a professional sees only assigned cases, including internal notes", async () => {
    const ctx = { userId: ID.pro, roles: ["immigration_professional"] as const };
    expect(await count(ctx, "cases")).toBe(1);
    expect(await count(ctx, "case_notes")).toBe(2);
    expect(await count(ctx, "clients")).toBe(1);
  });

  it("assignment ending revokes professional access immediately", async () => {
    await owner`update case_assignments set ended_at = now() where user_id = ${ID.pro}`;
    expect(await count({ userId: ID.pro, roles: ["immigration_professional"] }, "cases")).toBe(0);
    await owner`update case_assignments set ended_at = null where user_id = ${ID.pro}`;
  });

  it("employer HR sees only employees who consented to sharing", async () => {
    const ctx = { userId: ID.hr, roles: ["employer_admin"] as const };
    expect(await count(ctx, "cases")).toBe(1); // Bob only, not Carol
    expect(await count(ctx, "clients")).toBe(1);
    expect(await count(ctx, "documents")).toBe(0); // Carol's document stays private
  });

  it("forged role claims in the context do not grant extra rows unless the role is genuinely staff", async () => {
    // The DB trusts app.roles, so roles MUST come from the server-side session, never from the request.
    // This test documents that boundary: a client context cannot see others' data.
    expect(await count({ userId: ID.bob, roles: ["client"] }, "cases")).toBe(1);
  });

  it("platform staff can see all cases", async () => {
    expect(await count({ userId: ID.author, roles: ["compliance_admin"] }, "cases")).toBe(3);
  });

  it("a client cannot insert a case for someone else", async () => {
    await expect(
      withRequestContext(db, { userId: ID.alice, roles: ["client"] }, (tx) =>
        tx.execute(sql`insert into cases (reference, client_id, destination_country_id) values ('GI-X', ${ID.cBob}, ${ID.country})`),
      ),
    ).rejects.toSatisfy(pgError(/row-level security|case_staff_only/));
  });

  it("the audit log is append-only and hash-chained", async () => {
    await withRequestContext(db, { userId: ID.alice, roles: ["client"] }, async (tx) => {
      await tx.execute(sql`insert into audit_logs (actor_id, action, entity_type, row_hash) values (${ID.alice}, 'login', 'user', '')`);
      await tx.execute(sql`insert into audit_logs (actor_id, action, entity_type, row_hash) values (${ID.alice}, 'view', 'case', '')`);
    });
    const rows = await owner`select prev_hash, row_hash from audit_logs order by seq`;
    expect(rows[1]!.prev_hash).toBe(rows[0]!.row_hash);
    expect(rows[0]!.row_hash).toMatch(/^[0-9a-f]{64}$/);
    await expect(owner`update audit_logs set action = 'tampered'`).rejects.toThrow(/append-only/);
    await expect(
      withRequestContext(db, { userId: ID.alice, roles: ["super_admin"] }, (tx) => tx.execute(sql`delete from audit_logs`)),
    ).rejects.toSatisfy(pgError(/permission denied/));
  });

  it("published route versions are immutable and need verification by a second person", async () => {
    const R = "40000000-0000-4000-8000-000000000001";
    const V = "50000000-0000-4000-8000-000000000001";
    await owner`insert into immigration_routes (id, country_id, slug, category, official_name) values (${R}, ${ID.country}, 'test-route', 'work', 'Synthetic route')`;
    await expect(
      owner`insert into route_versions (route_id, version_number, status, verification_status, verified_by, created_by) values (${R}, 1, 'in_review', 'verified', ${ID.author}, ${ID.author})`,
    ).rejects.toThrow(/four_eyes/);
    await owner`insert into route_versions (id, route_id, version_number, status, created_by) values (${V}, ${R}, 1, 'in_review', ${ID.author})`;
    await owner`insert into route_sources (country_id, route_version_id, type, title, url, publisher, verification_status) values (${ID.country}, ${V}, 'government_guidance', 'Synthetic', 'https://www.canada.ca/x', 'Synthetic', 'verified')`;
    await owner`update route_versions set status = 'published', verification_status = 'verified', verified_by = ${ID.pro} where id = ${V}`;
    await expect(owner`update route_versions set content = '{"x":1}' where id = ${V}`).rejects.toThrow(/immutable/);
    await expect(
      owner`insert into route_versions (route_id, version_number, status, created_by) values (${R}, 2, 'published', ${ID.author})`,
    ).rejects.toThrow(/publish_requires_verification|route_publication_sources/);
  });

  it("a professional cannot be published without human verification", async () => {
    await expect(owner`insert into professionals (user_id, slug, is_published) values (${ID.pro}, 'pro', true)`).rejects.toThrow(
      /publish_requires_verification/,
    );
  });
});
