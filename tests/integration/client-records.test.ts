import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import * as cl from "@/modules/clients/service";
import * as dr from "@/modules/compliance/data-requests";
import { authenticate, createSession, resolveSession } from "@/modules/identity/auth";
import { hashPassword } from "@/modules/identity/password";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const A = "00000000-0000-4000-8000-0000000000d1";
const B = "00000000-0000-4000-8000-0000000000d2";
const COMP = "00000000-0000-4000-8000-0000000000d3";
const EDITOR = "00000000-0000-4000-8000-0000000000d4";
const PW = "a long enough passphrase 42";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const as = <T>(userId: string, roles: string[], fn: (tx: never) => Promise<T>): Promise<T> => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);
const asA = <T>(fn: (tx: never) => Promise<T>): Promise<T> => as(A, ["client"], fn);
const asB = <T>(fn: (tx: never) => Promise<T>): Promise<T> => as(B, ["client"], fn);
const comp = { userId: COMP, roles: ["compliance_admin"] as never };
const asComp = <T>(fn: (tx: never) => Promise<T>): Promise<T> => as(COMP, ["compliance_admin"], fn);
const raw = (tx: never) => tx as unknown as ReturnType<typeof appDb>["db"];

d("client records, consents and data requests", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    const h = await hashPassword(PW);
    await createUser(owner, A, "a@example.test", "client", { passwordHash: h });
    await createUser(owner, B, "b@example.test", "client", { passwordHash: h });
    await createUser(owner, COMP, "comp@example.test", "compliance_admin", { passwordHash: h });
    await createUser(owner, EDITOR, "ed@example.test", "content_editor", { passwordHash: h });
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("creates the client record on first save and stores personal details", async () => {
    await asA((tx) => cl.updatePersonal(tx, A, { dateOfBirth: "1990-05-01", countryOfResidence: "ir", maritalStatus: "married", occupation: "Engineer" }));
    const r = await asA((tx) => cl.getRecords(tx, A));
    expect(r.client).toMatchObject({ countryOfResidence: "IR", maritalStatus: "married", occupation: "Engineer" });
    expect(r.profile?.dateOfBirth).toBe("1990-05-01");
    await expect(asA((tx) => cl.updatePersonal(tx, A, { dateOfBirth: "2999-01-01" }))).rejects.toThrow();
    await expect(asA((tx) => cl.updatePersonal(tx, A, { countryOfResidence: "XX" }))).rejects.toThrow();
  });

  it("encrypts passport numbers and only shows them masked", async () => {
    await asA((tx) => cl.addNationality(tx, A, { countryCode: "IR", passportNumber: "k12345678", passportExpiry: "2030-01-01", isPrimary: true }));
    await expect(asA((tx) => cl.addNationality(tx, A, { countryCode: "ir" }))).rejects.toThrow("duplicate");
    const [row] = await owner`select passport_number_encrypted from client_nationalities`;
    expect(row?.passport_number_encrypted).not.toContain("12345678");
    const r = await asA((tx) => cl.getRecords(tx, A));
    expect(r.nationalities[0]).toMatchObject({ countryCode: "IR", isPrimary: true, passportMasked: "••••••678" });
    expect(JSON.stringify(r)).not.toContain("K12345678");
  });

  it("adds addresses and family members; rejects end before start", async () => {
    await asA((tx) => cl.addAddress(tx, A, { kind: "residential", line1: "No. 10, Vali-asr St.", city: "Tehran", countryCode: "IR" }));
    await expect(asA((tx) => cl.addAddress(tx, A, { kind: "previous", line1: "Somewhere 1", city: "X", countryCode: "DE", validFrom: "2020-01-01", validTo: "2019-01-01" }))).rejects.toThrow("invalid_input");
    await asA((tx) => cl.addDependant(tx, A, { relationship: "child", givenName: "Ali", familyName: "Ahmadi", dateOfBirth: "2015-03-03" }));
    expect(await asA((tx) => cl.dashboardSummary(tx, A))).toMatchObject({ nationalities: 1, addresses: 1, dependants: 1, hasRecord: true });
  });

  it("another client cannot see or remove these records, even by id", async () => {
    const mine = await asA((tx) => cl.getRecords(tx, A));
    const depId = mine.dependants[0]!.id;
    await asB((tx) => cl.ensureClient(tx, B));
    expect((await asB((tx) => cl.getRecords(tx, B))).dependants).toEqual([]);
    await expect(asB((tx) => cl.removeRecord(tx, B, "dependant", depId))).rejects.toThrow("not_found");
    // Bypassing the service: RLS still hides A's rows from B.
    expect(await asB((tx) => raw(tx).execute("select count(*)::int as n from dependants" as never))).toMatchObject([{ n: 0 }]);
    expect(await asB((tx) => raw(tx).execute("select count(*)::int as n from client_nationalities" as never))).toMatchObject([{ n: 0 }]);
    await asA((tx) => cl.removeRecord(tx, A, "dependant", depId));
    expect((await asA((tx) => cl.getRecords(tx, A))).dependants).toEqual([]);
  });

  it("clients cannot link themselves to an employer or edit staff notes", async () => {
    await expect(asA((tx) => raw(tx).execute(`update clients set notes = 'x' where user_id = '${A}'` as never))).rejects.toSatisfy(pgError(/client_field_protected/));
    await expect(asA((tx) => raw(tx).execute(`update clients set sponsoring_organisation_id = gen_random_uuid() where user_id = '${A}'` as never))).rejects.toSatisfy(pgError(/client_field_protected/));
  });

  it("consents: give and withdraw keep a history; records cannot be deleted or rewritten", async () => {
    await asA((tx) => cl.setConsent(tx, A, "marketing", true, { locale: "fa" }));
    await asA((tx) => cl.setConsent(tx, A, "marketing", true, { locale: "fa" }));
    await asA((tx) => cl.setConsent(tx, A, "marketing", false, { locale: "fa" }));
    await asA((tx) => cl.setConsent(tx, A, "marketing", true, { locale: "fa" }));
    const rows = await asA((tx) => cl.listConsents(tx, A));
    expect(rows.filter((r) => r.consentType === "marketing").map((r) => r.withdrawnAt === null)).toEqual([true, false]);
    await expect(asA((tx) => raw(tx).execute(`delete from user_consents where user_id = '${A}'` as never))).rejects.toSatisfy(pgError(/consent_record_immutable/));
    await expect(asA((tx) => raw(tx).execute(`update user_consents set granted_at = now() - interval '1 year' where user_id = '${A}'` as never))).rejects.toSatisfy(pgError(/consent_record_immutable/));
  });

  it("export contains the person's own data, never secrets, and is recorded", async () => {
    const data = await asA((tx) => dr.exportMyData(tx, A));
    const s = JSON.stringify(data);
    expect(data.account?.email).toBe("a@example.test");
    expect(data.nationalities[0]?.passportNumber).toBe("K12345678");
    expect(s).not.toMatch(/passwordHash|mfaSecret|tokenHash|argon2/);
    expect(s).not.toContain("b@example.test");
    expect((await asA((tx) => dr.myRequests(tx, A)))[0]).toMatchObject({ type: "portability", status: "completed" });
  });

  it("people file requests but cannot change them; one open request per type", async () => {
    const id = await asA((tx) => dr.fileRequest(tx, A, { type: "erasure", details: "Please delete my account" }));
    await expect(asA((tx) => dr.fileRequest(tx, A, { type: "erasure" }))).rejects.toThrow("already_open");
    await expect(asA((tx) => dr.fileRequest(tx, A, { type: "rectification" }))).rejects.toThrow("reason_required");
    await expect(asA((tx) => raw(tx).execute(`update data_requests set status = 'completed' where id = '${id}'` as never))).rejects.toSatisfy(pgError(/data_request_staff_only/));
    await expect(asA((tx) => raw(tx).execute(`insert into data_requests (user_id, type, status, due_at) values ('${A}', 'access', 'completed', now())` as never))).rejects.toSatisfy(pgError(/data_request_staff_only/));
    expect((await asB((tx) => dr.myRequests(tx, B))).length).toBe(0);
  });

  it("only compliance staff handle requests, never their own", async () => {
    await expect(as(EDITOR, ["content_editor"], (tx) => dr.listRequests(tx, { userId: EDITOR, roles: ["content_editor"] }))).rejects.toThrow(/data_request:handle/);
    const list = await asComp((tx) => dr.listRequests(tx, comp));
    expect(list.map((r) => r.type)).toEqual(["erasure"]);
    const own = await asComp((tx) => dr.fileRequest(tx, COMP, { type: "access" }));
    await expect(asComp((tx) => dr.advanceRequest(tx, comp, own, "in_progress"))).rejects.toThrow("self_handling");
  });

  it("erasure is refused under a legal hold, then removes personal data and blocks sign-in", async () => {
    const [{ id }] = (await owner`select id from data_requests where user_id = ${A} and type = 'erasure'`) as unknown as [{ id: string }];
    const s = await createSession(app.db, A);
    await owner`insert into legal_holds (entity_type, entity_id, reason, placed_by) values ('user', ${A}, 'court order', ${COMP})`;
    await expect(asComp((tx) => dr.executeErasure(tx, comp, id))).rejects.toThrow("legal_hold");
    await owner`update legal_holds set released_at = now(), released_by = ${COMP}`;
    await asComp((tx) => dr.advanceRequest(tx, comp, id, "identity_check"));
    await asComp((tx) => dr.executeErasure(tx, comp, id));
    const [u] = await owner`select email, password_hash, status, deleted_at from users where id = ${A}`;
    expect(u).toMatchObject({ email: `erased-${A}@invalid`, password_hash: null, status: "deactivated" });
    expect((await owner`select count(*)::int n from client_nationalities`)[0]?.n).toBe(0);
    expect((await owner`select count(*)::int n from client_addresses`)[0]?.n).toBe(0);
    expect((await owner`select given_name, date_of_birth from profiles where user_id = ${A}`)[0]).toEqual({ given_name: null, date_of_birth: null });
    expect(await resolveSession(app.db, s.token)).toBeNull();
    expect(await authenticate(app.db, "a@example.test", PW)).toEqual({ ok: false, reason: "invalid_credentials" });
    expect((await owner`select status from data_requests where id = ${id}`)[0]?.status).toBe("completed");
    expect((await owner`select count(*)::int n from audit_logs where action = 'data_request.erasure.executed'`)[0]?.n).toBe(1);
  });

  it("closing a request needs a reason", async () => {
    const id = await asB((tx) => dr.fileRequest(tx, B, { type: "objection", details: "No marketing" }));
    await expect(asComp((tx) => dr.closeRequest(tx, comp, id, "completed", " "))).rejects.toThrow("reason_required");
    await asComp((tx) => dr.closeRequest(tx, comp, id, "completed", "Marketing turned off"));
    expect((await asB((tx) => dr.myRequests(tx, B)))[0]?.status).toBe("completed");
  });
});
