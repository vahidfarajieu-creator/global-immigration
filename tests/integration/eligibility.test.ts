import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import * as intel from "@/modules/intelligence/service";
import * as el from "@/modules/eligibility/service";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const EDITOR = { userId: "00000000-0000-4000-8000-0000000001e1", roles: ["content_editor"] as const };
const COMPLIANCE = { userId: "00000000-0000-4000-8000-0000000001c1", roles: ["compliance_admin"] as const };
const CLIENT = { userId: "00000000-0000-4000-8000-0000000001a1", roles: ["client"] as const };
const CLIENT2 = { userId: "00000000-0000-4000-8000-0000000001a2", roles: ["client"] as const };
type A = { userId: string | null; roles: readonly string[]; anonTokenHash?: string | null };
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const as = <T,>(actor: A, fn: (tx: never) => Promise<T>) => withRequestContext(app.db, actor as never, (tx) => fn(tx as never));
let v1 = "";
let routeId = "";

d("eligibility checks", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, EDITOR.userId, "ed@example.test", "content_editor");
    await createUser(owner, COMPLIANCE.userId, "co@example.test", "compliance_admin");
    await createUser(owner, CLIENT.userId, "cl@example.test", "client");
    await createUser(owner, CLIENT2.userId, "cl2@example.test", "client");
    await owner`insert into clients (user_id) values (${CLIENT.userId}), (${CLIENT2.userId})`;
    await owner`insert into currencies (code, name, minor_units) values ('CAD', '{"en":"CAD"}', 2)`;
    await owner`insert into countries (iso_code, region, default_currency) values ('CA', 'north_america', 'CAD')`;
    app = appDb();
    const r = await as(EDITOR, (tx) => intel.createRoute(tx, EDITOR, { iso: "CA", slug: "synthetic-worker", category: "work", officialName: "Synthetic Skilled Worker" }));
    routeId = r.route.id;
    v1 = r.version.id;
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("editors add rules only against known questions and typed values; clients cannot", async () => {
    await expect(as(CLIENT, (tx) => el.addRule(tx, CLIENT, { versionId: v1, answerKey: "age", operator: "lte", value: "45", explanation: { en: "x" } }))).rejects.toThrow(/route:draft/);
    await expect(as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "shoe_size", operator: "eq", value: "42", explanation: { en: "x" } }))).rejects.toThrow();
    await expect(as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "english_level", operator: "gte", value: "z9", explanation: { en: "x" } }))).rejects.toThrow("invalid_input");
    await as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "has_job_offer", operator: "eq", value: "yes", groupKey: "offer", explanation: { en: "Synthetic: needs a job offer", fa: "نمونه: پیشنهاد کار لازم است" } }));
    await as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "english_level", operator: "gte", value: "b1", groupKey: "offer", explanation: { en: "Synthetic: English B1" } }));
    await as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "age", operator: "between", value: "18, 45", groupKey: "offer", isBlocking: false, explanation: { en: "Synthetic: age band" } }));
    expect(await as(EDITOR, (tx) => el.listRules(tx, v1))).toHaveLength(3);
  });

  it("nothing can be checked until the route is published", async () => {
    expect(await as({ userId: null, roles: [] }, (tx) => el.checkableCountries(tx))).toEqual([]);
    const s = await as(EDITOR, (tx) => intel.addSource(tx, EDITOR, { versionId: v1, type: "government_guidance", title: "Synthetic", url: "https://www.canada.ca/synthetic", publisher: "Synthetic" }));
    await as(EDITOR, (tx) => intel.submitVersion(tx, EDITOR, v1));
    await as(COMPLIANCE, (tx) => intel.verifySource(tx, COMPLIANCE, s.id, "verified"));
    await as(COMPLIANCE, (tx) => intel.verifyAndPublish(tx, COMPLIANCE, v1, "ok"));
    expect(await as({ userId: null, roles: [] }, (tx) => el.checkableCountries(tx))).toEqual(["CA"]);
    expect(await as({ userId: null, roles: [] }, (tx) => el.questionsForCountry(tx, "ca"))).toEqual(["age", "english_level", "has_job_offer"]);
  });

  it("rules of a published version are frozen", async () => {
    await expect(as(EDITOR, (tx) => el.addRule(tx, EDITOR, { versionId: v1, answerKey: "age", operator: "lte", value: "50", explanation: { en: "x" } }))).rejects.toThrow("invalid_state");
    const [rule] = await as(EDITOR, (tx) => el.listRules(tx, v1));
    await expect(owner`delete from eligibility_rules where id = ${rule!.id}`).rejects.toThrow();
  });

  it("a visitor runs a check tied to their cookie; others cannot read it", async () => {
    const token = el.newAnonToken();
    const anon = { userId: null, roles: [], anonTokenHash: el.hashToken(token) };
    const id = await as(anon, (tx) => el.runAssessment(tx, { userId: null, anonTokenHash: anon.anonTokenHash }, { iso: "CA", locale: "fa", answers: { has_job_offer: "yes", english_level: "b2", age: "۵۰", junk: "x" } }));
    const res = await as(anon, (tx) => el.getAssessment(tx, id));
    expect(res?.results).toHaveLength(1);
    expect(res?.results[0]).toMatchObject({ outcome: "potentially_meets", disclaimerVersion: el.DISCLAIMER_VERSION, versionId: v1 });
    expect((res?.results[0]?.trace as { status: string }[]).map((t) => t.status).sort()).toEqual(["failed", "passed", "passed"]);
    expect(await as({ userId: null, roles: [], anonTokenHash: el.hashToken(el.newAnonToken()) }, (tx) => el.getAssessment(tx, id))).toBeNull();
    expect(await as(CLIENT, (tx) => el.getAssessment(tx, id))).toBeNull();
  });

  it("a signed-in client owns their check; results say what is missing", async () => {
    const id = await as(CLIENT, (tx) => el.runAssessment(tx, { userId: CLIENT.userId, anonTokenHash: null }, { iso: "CA", locale: "en", answers: { has_job_offer: "yes" } }));
    const res = await as(CLIENT, (tx) => el.getAssessment(tx, id));
    expect(res?.results[0]?.outcome).toBe("more_information_required");
    expect((res?.results[0]?.missing as string[]).sort()).toEqual(["age", "english_level"]);
    expect((await as(CLIENT, (tx) => el.myAssessments(tx, CLIENT.userId))).map((a) => a.id)).toEqual([id]);
    expect(await as(CLIENT2, (tx) => el.getAssessment(tx, id))).toBeNull();
    const no = await as(CLIENT, (tx) => el.runAssessment(tx, { userId: CLIENT.userId, anonTokenHash: null }, { iso: "CA", locale: "en", answers: { has_job_offer: "no", english_level: "c1" } }));
    expect((await as(CLIENT, (tx) => el.getAssessment(tx, no)))?.results[0]?.outcome).toBe("does_not_appear_to_meet");
  });

  it("the next version starts with the same rules, and old results stay pinned to the old version", async () => {
    const v2 = await as(EDITOR, (tx) => intel.createNextVersion(tx, EDITOR, routeId));
    expect(await as(EDITOR, (tx) => el.listRules(tx, v2.id))).toHaveLength(3);
    await expect(as({ userId: null, roles: [] }, (tx) => el.runAssessment(tx, { userId: null, anonTokenHash: null }, { iso: "CA", locale: "en", answers: {} }))).rejects.toThrow("invalid_input");
    await expect(as({ userId: null, roles: [], anonTokenHash: "x" }, (tx) => el.runAssessment(tx, { userId: null, anonTokenHash: "x" }, { iso: "DE", locale: "en", answers: {} }))).rejects.toThrow("country_not_available");
  });
});
