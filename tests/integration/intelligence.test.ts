/**
 * Uses clearly SYNTHETIC route data ("Synthetic Skilled Worker", example.gov.test style values) to test the
 * workflow. None of it is presented as a real requirement.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { sql } from "drizzle-orm";
import { withRequestContext } from "@/db/context";
import * as intel from "@/modules/intelligence/service";
import { checkSources, contentHash } from "@/modules/intelligence/source-monitor";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const EDITOR = { userId: "00000000-0000-4000-8000-0000000000e1", roles: ["content_editor"] as const };
const COMPLIANCE = { userId: "00000000-0000-4000-8000-0000000000c1", roles: ["compliance_admin"] as const };
const COMPLIANCE2 = { userId: "00000000-0000-4000-8000-0000000000c2", roles: ["compliance_admin"] as const };
const CLIENT = { userId: "00000000-0000-4000-8000-0000000000a1", roles: ["client"] as const };
type A = { userId: string; roles: readonly string[] };

let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const as = <T,>(actor: A, fn: (tx: never) => Promise<T>) => withRequestContext(app.db, actor as never, (tx) => fn(tx as never));

let routeId = "";
let v1 = "";
let srcId = "";

d("immigration intelligence workflow", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, EDITOR.userId, "ed@example.test", "content_editor");
    await createUser(owner, COMPLIANCE.userId, "co@example.test", "compliance_admin");
    await createUser(owner, COMPLIANCE2.userId, "co2@example.test", "compliance_admin");
    await createUser(owner, CLIENT.userId, "cl@example.test", "client");
    await owner`insert into currencies (code, name, minor_units) values ('CAD', '{"en":"CAD"}', 2)`;
    await owner`insert into countries (iso_code, region, default_currency) values ('CA', 'north_america', 'CAD')`;
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("clients cannot write immigration data, even bypassing the service (RLS)", async () => {
    await expect(as(CLIENT, (tx) => intel.createRoute(tx, CLIENT as never, { iso: "CA", slug: "x", category: "work", officialName: "X" }))).rejects.toBeInstanceOf(ForbiddenError);
    const updated = await as(CLIENT, (tx: never) => (tx as typeof app.db).execute(sql`update countries set sort_order = 99 returning id`));
    expect([...(updated as unknown as unknown[])]).toHaveLength(0); // RLS: the update matches no rows for a client
    await expect(
      as(CLIENT, (tx: never) => (tx as typeof app.db).execute(sql`insert into authorities (country_id, name, official_url) select id, '{}', 'https://x.gov' from countries`)),
    ).rejects.toSatisfy(pgError(/row-level security/));
  });

  it("authorities: https only, domain hint recorded, compliance verifies", async () => {
    await expect(as(EDITOR, (tx) => intel.addAuthority(tx, EDITOR, { iso: "CA", name: { en: "Synthetic" }, officialUrl: "http://example.com" }))).rejects.toThrow();
    const a = await as(EDITOR, (tx) => intel.addAuthority(tx, EDITOR, { iso: "CA", name: { en: "Synthetic authority" }, officialUrl: "https://www.canada.ca/en/synthetic" }));
    expect(a.urlDomainVerified).toBe(true);
    const b = await as(EDITOR, (tx) => intel.addAuthority(tx, EDITOR, { iso: "CA", name: { en: "Lookalike" }, officialUrl: "https://canada.ca.example.com/x" }));
    expect(b.urlDomainVerified).toBe(false);
    await expect(as(EDITOR, (tx) => intel.verifyAuthority(tx, EDITOR, a.id, "verified"))).rejects.toBeInstanceOf(ForbiddenError);
    await as(COMPLIANCE, (tx) => intel.verifyAuthority(tx, COMPLIANCE, a.id, "verified"));
  });

  it("editor creates a route with a first draft version", async () => {
    const r = await as(EDITOR, (tx) => intel.createRoute(tx, EDITOR, { iso: "CA", slug: "synthetic-worker", category: "work", officialName: "Synthetic Skilled Worker" }));
    routeId = r.route.id;
    v1 = r.version.id;
    expect(r.version.versionNumber).toBe(1);
    await expect(as(EDITOR, (tx) => intel.createRoute(tx, EDITOR, { iso: "CA", slug: "synthetic-worker", category: "work", officialName: "Dup" }))).rejects.toThrow("duplicate");
  });

  it("cannot submit a version with no source", async () => {
    await expect(as(EDITOR, (tx) => intel.submitVersion(tx, EDITOR, v1))).rejects.toThrow("no_verified_source");
  });

  it("drafts content, sources, requirements and fees", async () => {
    await as(EDITOR, (tx) =>
      intel.saveVersionContent(tx, EDITOR, { versionId: v1, locale: "en", sections: { overview: "Synthetic overview", family: "Synthetic family text" }, effectiveFrom: "2026-01-01" }),
    );
    const s = await as(EDITOR, (tx) =>
      intel.addSource(tx, EDITOR, { versionId: v1, type: "government_guidance", title: "Synthetic guidance", url: "https://www.canada.ca/synthetic", publisher: "Synthetic" }),
    );
    srcId = s.id;
    await as(EDITOR, (tx) => intel.addRequirement(tx, EDITOR, { versionId: v1, type: "language", code: "language_test", description: { en: "Synthetic language requirement" }, sourceId: s.id }));
    await as(EDITOR, (tx) =>
      intel.addFee(tx, EDITOR, { versionId: v1, label: { en: "Synthetic fee" }, amount: "100.00", currency: "CAD", effectiveFrom: "2026-01-01", sourceId: s.id }),
    );
    await expect(
      as(EDITOR, (tx) => intel.addFee(tx, EDITOR, { versionId: v1, label: { en: "x" }, amount: "1", currency: "CAD", effectiveFrom: "2026-01-01", sourceId: "00000000-0000-4000-8000-000000000999" })),
    ).rejects.toThrow("fee_without_source");
    await as(EDITOR, (tx) => intel.submitVersion(tx, EDITOR, v1));
  });

  it("nothing is public before publication", async () => {
    expect(await as(CLIENT, (tx) => intel.getPublishedRoute(tx, "ca", "synthetic-worker"))).toBeNull();
  });

  it("publication is refused while any source is unverified, and by the author", async () => {
    await expect(as(COMPLIANCE, (tx) => intel.verifyAndPublish(tx, COMPLIANCE, v1))).rejects.toThrow("no_verified_source");
    await as(COMPLIANCE, (tx) => intel.verifySource(tx, COMPLIANCE, srcId, "verified"));
    const selfAuthor = { userId: EDITOR.userId, roles: ["compliance_admin"] as const };
    await expect(as(selfAuthor, (tx) => intel.verifyAndPublish(tx, selfAuthor, v1))).rejects.toThrow("self_verification");
    await expect(as(EDITOR, (tx) => intel.verifyAndPublish(tx, EDITOR, v1))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("the database refuses to publish without verified sources even if the service is bypassed", async () => {
    const [{ id }] = (await owner`insert into route_versions (route_id, version_number, status, created_by) values (${routeId}, 99, 'draft', ${EDITOR.userId}) returning id`) as unknown as [{ id: string }];
    await expect(owner`update route_versions set status = 'published', verification_status = 'verified', verified_by = ${COMPLIANCE.userId} where id = ${id}`).rejects.toSatisfy(
      pgError(/route_publication_sources/),
    );
    await owner`delete from route_versions where id = ${id}`.catch(() => undefined);
    await owner.unsafe(`alter table route_versions disable trigger trg_route_versions_immutable; delete from route_versions where version_number = 99; alter table route_versions enable trigger trg_route_versions_immutable;`);
  });

  it("a second person verifies and publishes; the public sees it with sources and verification date", async () => {
    await as(COMPLIANCE, (tx) => intel.verifyAndPublish(tx, COMPLIANCE, v1, "Checked against synthetic source"));
    const pub = await as(CLIENT, (tx) => intel.getPublishedRoute(tx, "ca", "synthetic-worker"));
    expect(pub?.version.versionNumber).toBe(1);
    expect(pub?.version.verifiedAt).toBeInstanceOf(Date);
    expect(pub?.sources).toHaveLength(1);
    expect(pub?.fees[0]!.amount).toBe("100.00");
    expect(pub?.reviews[0]!.decision).toBe("verified");
  });

  it("published requirements and fees are frozen", async () => {
    await expect(owner`update government_fees set amount = 1 where route_version_id = ${v1}`).rejects.toThrow(/route_version_frozen/);
    await expect(owner`delete from route_requirements where route_version_id = ${v1}`).rejects.toThrow(/route_version_frozen/);
  });

  it("a new version copies everything, needs re-verification, and supersedes v1 while keeping it", async () => {
    const v2 = await as(EDITOR, (tx) => intel.createNextVersion(tx, EDITOR, routeId));
    const detail = await as(EDITOR, (tx) => intel.getVersionDetail(tx, v2.id));
    expect(detail.sources[0]!.verificationStatus).toBe("unverified");
    expect(detail.fees).toHaveLength(1);
    expect(detail.requirements).toHaveLength(1);
    await as(EDITOR, (tx) => intel.saveVersionContent(tx, EDITOR, { versionId: v2.id, locale: "en", sections: { overview: "Synthetic overview v2" } }));
    await as(EDITOR, (tx) => intel.submitVersion(tx, EDITOR, v2.id));
    await as(COMPLIANCE2, (tx) => intel.verifySource(tx, COMPLIANCE2, detail.sources[0]!.id, "verified"));
    await as(COMPLIANCE2, (tx) => intel.verifyAndPublish(tx, COMPLIANCE2, v2.id));
    const pub = await as(CLIENT, (tx) => intel.getPublishedRoute(tx, "ca", "synthetic-worker"));
    expect(pub?.version.versionNumber).toBe(2);
    const rows = await owner`select version_number, status from route_versions where route_id = ${routeId} order by version_number`;
    expect(rows.map((r) => r.status)).toEqual(["superseded", "published"]);
  });

  it("rejecting sends a version back to draft with notes", async () => {
    const v3 = await as(EDITOR, (tx) => intel.createNextVersion(tx, EDITOR, routeId));
    await as(EDITOR, (tx) => intel.submitVersion(tx, EDITOR, v3.id));
    await as(COMPLIANCE, (tx) => intel.rejectVersion(tx, COMPLIANCE, v3.id, "Synthetic reason"));
    const d3 = await as(EDITOR, (tx) => intel.getVersionDetail(tx, v3.id));
    expect(d3.version.status).toBe("draft");
    expect(d3.reviews[0]!.notes).toBe("Synthetic reason");
  });

  it("the source monitor baselines, then flags changed pages for re-verification", async () => {
    let page = "<html><body><h1>Synthetic</h1><script>var t=Date.now()</script></body></html>";
    const fetcher = async () => ({ ok: true, status: 200, text: page });
    const r1 = await as(COMPLIANCE, (tx) => checkSources(tx, fetcher));
    expect(r1).toMatchObject({ checked: 1, baselined: 1, changed: [] });
    page = "<html><body><h1>Synthetic</h1><script>var t=12345</script></body></html>"; // script-only change ignored
    const r2 = await as(COMPLIANCE, (tx) => checkSources(tx, fetcher));
    expect(r2.changed).toHaveLength(0);
    page = "<html><body><h1>Synthetic CHANGED</h1></body></html>";
    const r3 = await as(COMPLIANCE, (tx) => checkSources(tx, fetcher));
    expect(r3.changed).toHaveLength(1);
    const pub = await as(CLIENT, (tx) => intel.getPublishedRoute(tx, "ca", "synthetic-worker"));
    expect(pub?.version.verificationStatus).toBe("outdated");
    expect(contentHash("<p>A  b</p>")).toBe(contentHash("<div>a b</div>"));
  });

  it("advice cannot be enabled for an unverified country, and is switched off if verification lapses", async () => {
    await expect(as(COMPLIANCE, (tx) => intel.setAdviceEnabled(tx, COMPLIANCE, "CA", true))).rejects.toThrow("country_not_verified");
    await expect(as(EDITOR, (tx) => intel.setCountryVerification(tx, EDITOR, "CA", "verified"))).rejects.toBeInstanceOf(ForbiddenError);
    await as(COMPLIANCE, (tx) => intel.setCountryVerification(tx, COMPLIANCE, "CA", "verified"));
    await as(COMPLIANCE, (tx) => intel.setAdviceEnabled(tx, COMPLIANCE, "CA", true));
    await as(COMPLIANCE, (tx) => intel.setCountryVerification(tx, COMPLIANCE, "CA", "outdated"));
    const [c] = await owner`select advice_enabled from countries where iso_code = 'CA'`;
    expect(c!.advice_enabled).toBe(false);
    await expect(owner`update countries set advice_enabled = true where iso_code = 'CA'`).rejects.toThrow(/countries_advice_requires_verified/);
  });

  it("editing a verified country profile sends it back to review", async () => {
    await as(COMPLIANCE, (tx) => intel.setCountryVerification(tx, COMPLIANCE, "CA", "verified"));
    await as(EDITOR, (tx) => intel.updateCountryProfile(tx, { userId: EDITOR.userId, roles: ["platform_admin"] }, { iso: "CA", locale: "fa", summary: "خلاصهٔ آزمایشی" }));
    const [c] = await owner`select verification_status, profile from countries where iso_code = 'CA'`;
    expect(c!.verification_status).toBe("in_review");
    expect(c!.profile.fa.summary).toBe("خلاصهٔ آزمایشی");
  });
});
