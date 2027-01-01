import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import { COUNTRY_SEED, CURRENCY_SEED } from "@/data/countries.seed";
import { COUNTRY_DRAFTS } from "@/data/country-drafts";
import { getCountryPublic } from "@/modules/intelligence/countries";
import { loadCountryDraft } from "@/modules/intelligence/draft-loader";
import { getPublishedRoute, verifyAndPublish } from "@/modules/intelligence/service";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const AUTHOR = { userId: "00000000-0000-4000-8000-0000000000d1", roles: ["platform_admin"] as const };
const EDITOR = { userId: "00000000-0000-4000-8000-0000000000d2", roles: ["content_editor"] as const };
const PUBLIC = { userId: null, roles: [] as const };
type A = { userId: string | null; roles: readonly string[] };

let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const as = <T,>(actor: A, fn: (tx: never) => Promise<T>) => withRequestContext(app.db, actor as never, (tx) => fn(tx as never));
const load = async (actor: A) => {
  const out = [];
  for (const draft of COUNTRY_DRAFTS) out.push(await as(actor, (tx) => loadCountryDraft(tx, actor as never, draft)));
  return out;
};

d("loading the country drafts", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, AUTHOR.userId, "author@example.test", "platform_admin");
    await createUser(owner, EDITOR.userId, "editor@example.test", "content_editor");
    for (const [code, minor] of CURRENCY_SEED) await owner`insert into currencies (code, name, minor_units) values (${code}, '{}', ${minor})`;
    for (const c of COUNTRY_SEED) await owner`insert into countries (iso_code, region, default_currency) values (${c.iso}, ${c.region}, ${c.currency})`;
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("needs the country permission", async () => {
    await expect(as(EDITOR, (tx) => loadCountryDraft(tx, EDITOR as never, COUNTRY_DRAFTS[0]!))).rejects.toBeInstanceOf(ForbiddenError);
    const [n] = await owner`select count(*)::int as n from immigration_routes`;
    expect(n!.n).toBe(0);
  });

  it("saves every country, and verifies or publishes nothing", async () => {
    const results = await load(AUTHOR);
    const routes = COUNTRY_DRAFTS.reduce((n, c) => n + c.routes.length, 0);
    expect(results.reduce((n, r) => n + r.submitted.length + r.leftAsDraft.length, 0)).toBe(routes);
    const [v] = await owner`select count(*)::int as n, count(*) filter (where status in ('draft','in_review'))::int as open, count(*) filter (where verification_status = 'verified')::int as verified from route_versions`;
    expect(v).toEqual({ n: routes, open: routes, verified: 0 });
    const [s] = await owner`select count(*) filter (where verification_status = 'verified')::int as n, count(*) filter (where retrieved_at::date > '2027-01-01')::int as late from route_sources`;
    expect(s).toEqual({ n: 0, late: 0 });
    const [c] = await owner`select count(*) filter (where verification_status = 'verified')::int as verified, count(*) filter (where profile->'fa'->>'summary' <> '' and profile->'en'->>'summary' <> '')::int as filled from countries`;
    expect(c).toEqual({ verified: 0, filled: COUNTRY_SEED.length });
    const [a] = await owner`select count(*) filter (where verification_status = 'verified')::int as n from authorities`;
    expect(a!.n).toBe(0);
  });

  it("shows visitors nothing from the drafts", async () => {
    for (const draft of COUNTRY_DRAFTS) {
      const pub = await as(PUBLIC, (tx) => getCountryPublic(tx, draft.iso.toLowerCase()));
      expect(pub!.routes).toHaveLength(0);
      expect(pub!.authorities).toHaveLength(0);
      expect(await as(PUBLIC, (tx) => getPublishedRoute(tx, draft.iso, draft.routes[0]!.slug))).toBeNull();
    }
  });

  it("keeps routes with open points out of the review queue", async () => {
    const rows = await owner`select v.status, v.change_summary like '%To settle before approval%' as open from route_versions v`;
    for (const r of rows) expect(r.status).toBe(r.open ? "draft" : "in_review");
  });

  it("the author can't approve their own draft", async () => {
    const [v] = await owner`select id from route_versions where status = 'in_review' limit 1`;
    const both = { userId: AUTHOR.userId, roles: ["platform_admin", "compliance_admin"] as const };
    await expect(as(both, (tx) => verifyAndPublish(tx, both as never, v!.id as string))).rejects.toThrow("self_verification");
  });

  it("changes nothing when run again, and never touches a verified country", async () => {
    await owner`update countries set verification_status = 'verified', profile = '{"en":{"summary":"Checked text"}}' where iso_code = 'CA'`;
    const before = await owner`select count(*)::int as n from route_sources`;
    const again = await load(AUTHOR);
    expect(again.every((r) => r.summary === "kept" && r.authoritiesAdded === 0 && !r.submitted.length && !r.leftAsDraft.length)).toBe(true);
    expect(await owner`select count(*)::int as n from route_sources`).toEqual(before);
    const [ca] = await owner`select verification_status, profile from countries where iso_code = 'CA'`;
    expect(ca).toEqual({ verification_status: "verified", profile: { en: { summary: "Checked text" } } });
  });
});
