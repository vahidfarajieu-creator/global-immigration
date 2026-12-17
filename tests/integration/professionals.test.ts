import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import type { ObjectStore } from "@/lib/server/files/storage";
import * as cs from "@/modules/cases/service";
import * as pro from "@/modules/professionals/service";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const P = "00000000-0000-4000-8000-0000000000f1";
const P2 = "00000000-0000-4000-8000-0000000000f2";
const COMP = "00000000-0000-4000-8000-0000000000f3";
const ADMIN = "00000000-0000-4000-8000-0000000000f4";
const CLIENT = "00000000-0000-4000-8000-0000000000f5";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
type Tx = never;
const as = <T>(userId: string | null, roles: string[], fn: (tx: Tx) => Promise<T>): Promise<T> => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);
const asP = <T>(fn: (tx: Tx) => Promise<T>) => as(P, ["client"], fn);
const asP2 = <T>(fn: (tx: Tx) => Promise<T>) => as(P2, ["client"], fn);
const asComp = <T>(fn: (tx: Tx) => Promise<T>) => as(COMP, ["compliance_admin"], fn);
const asAdmin = <T>(fn: (tx: Tx) => Promise<T>) => as(ADMIN, ["platform_admin"], fn);
const asAnon = <T>(fn: (tx: Tx) => Promise<T>) => as(null, [], fn);
const raw = (tx: Tx) => tx as unknown as ReturnType<typeof appDb>["db"];
const comp = { userId: COMP, roles: ["compliance_admin"] as never };
const admin = { userId: ADMIN, roles: ["platform_admin"] as never };
const pActor = { userId: P, roles: ["client"] as never };

class MemStore implements ObjectStore {
  kind = "local" as const;
  files = new Map<string, Buffer>();
  async put(k: string, b: Buffer) { this.files.set(k, b); }
  async get(k: string) { return this.files.get(k)!; }
  async remove(k: string) { this.files.delete(k); }
}
const deps = { store: new MemStore(), scan: async () => ({ status: "clean" as const }), allowUnscanned: false };
const PDF = Buffer.concat([Buffer.from("%PDF-1.7\n"), randomBytes(100)]);
let profId = "";

d("professional directory and verification", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, P, "pro@example.test", "client");
    await createUser(owner, P2, "pro2@example.test", "client");
    await createUser(owner, COMP, "comp@example.test", "compliance_admin");
    await createUser(owner, ADMIN, "admin@example.test", "platform_admin");
    await createUser(owner, CLIENT, "client@example.test", "client");
    await owner`insert into profiles (user_id, given_name, family_name) values (${P}, 'Sara', 'Ahmadi'), (${P2}, 'Reza', 'Karimi')`;
    await owner`insert into countries (iso_code, region, default_currency) values ('CA', 'north_america', 'CAD'), ('DE', 'europe', 'EUR')`;
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("a signed-in user registers as a professional and fills in the profile", async () => {
    profId = await asP((tx) => pro.register(tx, P));
    await expect(asP((tx) => pro.register(tx, P))).rejects.toThrow("already_registered");
    await asP((tx) => pro.updateProfile(tx, P, { bioFa: "وکیل مهاجرت کانادا", bioEn: "Canadian immigration lawyer", specialisms: ["work", "study"] }));
    await asP((tx) => pro.addQualification(tx, P, { title: "LLB", institution: "University of Toronto", countryCode: "ca" }));
    await asP((tx) => pro.addRegistration(tx, P, { regulatorName: "College of Immigration and Citizenship Consultants", registrationNumber: "R123456", countryCode: "CA", publicRegisterUrl: "https://college-ic.ca/register" }));
    await expect(asP((tx) => pro.addRegistration(tx, P, { regulatorName: "x", registrationNumber: "1", countryCode: "CA", publicRegisterUrl: "http://insecure.example" }))).rejects.toThrow();
    await asP((tx) => pro.addLanguage(tx, P, "fa", "native"));
    await asP((tx) => pro.addLanguage(tx, P, "en", "fluent"));
    const v = await asP((tx) => pro.getMyProfile(tx, P));
    await asP((tx) => pro.requestCountry(tx, P, "CA", v!.registrations[0]!.id));
    await expect(asP((tx) => pro.requestCountry(tx, P, "CA"))).rejects.toThrow("duplicate");
    expect(pro.missingForSubmission(await asP((tx) => pro.getMyProfile(tx, P)))).toEqual(["evidence_identity", "evidence_regulatory_registration"]);
    await expect(asP((tx) => pro.submitForVerification(tx, P))).rejects.toThrow("incomplete");
  });

  it("a professional cannot verify or publish themselves, even bypassing the service", async () => {
    await expect(asP((tx) => raw(tx).execute(`update professionals set status = 'verified' where user_id = '${P}'` as never))).rejects.toSatisfy(pgError(/professional_protected/));
    await expect(asP((tx) => raw(tx).execute(`update professionals set is_published = true where user_id = '${P}'` as never))).rejects.toSatisfy(pgError(/professional_protected/));
    await expect(asP((tx) => raw(tx).execute(`update professional_jurisdictions set verified_at = now()` as never))).rejects.toSatisfy(pgError(/professional_protected/));
    await expect(asP((tx) => raw(tx).execute(`insert into verification_checks (professional_id, type, result) values ('${profId}', 'identity', 'passed')` as never))).rejects.toSatisfy(pgError(/verification_reviewer_only/));
    // Nor can they give themselves the professional role.
    await expect(asP((tx) => raw(tx).execute(`insert into user_roles (user_id, role_id) select '${P}', id from roles where key = 'immigration_professional'` as never))).rejects.toSatisfy(pgError(/role_change_self/));
  });

  it("evidence is uploaded, encrypted, and the profile goes to compliance; it is then frozen", async () => {
    await asP((tx) => pro.submitEvidence(tx, pActor, deps, "identity", { name: "passport.pdf", data: PDF }));
    await asP((tx) => pro.submitEvidence(tx, pActor, deps, "regulatory_registration", { name: "licence.pdf", data: PDF }));
    // Replacing evidence makes a new version of the same document, not a new check.
    await asP((tx) => pro.submitEvidence(tx, pActor, deps, "identity", { name: "passport2.pdf", data: PDF }));
    const [n] = await owner`select count(*)::int as n from verification_checks where professional_id = ${profId}`;
    expect(n!.n).toBe(2);
    expect(deps.store.files.size).toBe(3);
    await asP((tx) => pro.submitForVerification(tx, P));
    await expect(asP((tx) => pro.addQualification(tx, P, { title: "MBA", institution: "X Uni" }))).rejects.toThrow("invalid_state");
    // Another professional sees none of it.
    await asP2((tx) => pro.register(tx, P2));
    expect(await asP2((tx) => raw(tx).execute("select count(*)::int as n from verification_checks" as never))).toMatchObject([{ n: 0 }]);
    expect(await asP2((tx) => raw(tx).execute("select count(*)::int as n from documents" as never))).toMatchObject([{ n: 0 }]);
  });

  it("nobody sees an unverified professional in the directory", async () => {
    expect(await asAnon((tx) => pro.listDirectory(tx))).toEqual([]);
    expect(await asAnon((tx) => raw(tx).execute("select count(*)::int as n from professionals" as never))).toMatchObject([{ n: 0 }]);
    expect(await asAnon((tx) => pro.getPublicProfile(tx, "anything"))).toBeNull();
  });

  it("only compliance verifies, never for themselves, and only after identity and licence checks pass", async () => {
    await expect(asAdmin((tx) => pro.decide(tx, admin, profId, "verified"))).rejects.toThrow(/professional:verify/);
    await expect(asComp((tx) => pro.decide(tx, comp, profId, "verified"))).rejects.toThrow("verification_incomplete");
    const r = await asComp((tx) => pro.getForReview(tx, comp, profId));
    expect(r.evidence).toHaveLength(2);
    const idCheck = r.checks.find((c) => c.type === "identity")!;
    const regCheck = r.checks.find((c) => c.type === "regulatory_registration")!;
    await expect(asComp((tx) => pro.decideCheck(tx, comp, idCheck.id, { result: "failed" }))).rejects.toThrow("notes_required");
    await asComp((tx) => pro.decideCheck(tx, comp, idCheck.id, { result: "passed" }));
    await expect(asComp((tx) => pro.decide(tx, comp, profId, "verified"))).rejects.toThrow("verification_incomplete");
    await asComp((tx) => pro.decideCheck(tx, comp, regCheck.id, { result: "passed", expiresAt: "2030-01-01" }));
    const [c] = await owner`select reviewer_id, checked_at from verification_checks where id = ${idCheck.id}`;
    expect(c!.reviewer_id).toBe(COMP);
    await asComp((tx) => pro.decide(tx, comp, profId, "verified"));
    const [p] = await owner`select status, verified_by, is_published from professionals where id = ${profId}`;
    expect(p).toMatchObject({ status: "verified", verified_by: COMP, is_published: false });
    const [role] = await owner`select count(*)::int as n from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${P} and r.key = 'immigration_professional'`;
    expect(role!.n).toBe(1);
  });

  it("a compliance reviewer who is also a professional cannot review their own profile", async () => {
    await owner`insert into professionals (user_id, slug) values (${COMP}, 'p-self')`;
    const [self] = await owner`select id from professionals where user_id = ${COMP}`;
    await expect(asComp((tx) => pro.decide(tx, comp, self!.id, "verified"))).rejects.toThrow("self_review");
    await expect(asComp((tx) => raw(tx).execute(`update professionals set status = 'verified' where user_id = '${COMP}'` as never))).rejects.toSatisfy(pgError(/professional_protected/));
  });

  it("the directory lists them only once published, with only approved countries and checked licences", async () => {
    const [p2] = await owner`select id from professionals where user_id = ${P2}`;
    await expect(asComp((tx) => pro.setPublished(tx, comp, p2!.id as string, true))).rejects.toThrow("invalid_state");
    await asComp((tx) => pro.setPublished(tx, comp, profId, true));
    let list = await asAnon((tx) => pro.listDirectory(tx));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Sara Ahmadi", countries: [], languages: expect.arrayContaining(["fa", "en"]) });
    expect((await asAnon((tx) => pro.getPublicProfile(tx, list[0]!.slug)))!.registrations).toEqual([]);

    const j = (await asComp((tx) => pro.getForReview(tx, comp, profId))).countries[0]!;
    await asComp((tx) => pro.decideCountry(tx, comp, j.id, true));
    list = await asAnon((tx) => pro.listDirectory(tx, { country: "ca", language: "fa", specialism: "work" }));
    expect(list[0]!.countries).toEqual(["CA"]);
    expect(await asAnon((tx) => pro.listDirectory(tx, { country: "DE" }))).toEqual([]);
    const pub = await asAnon((tx) => pro.getPublicProfile(tx, list[0]!.slug));
    expect(pub!.registrations).toEqual([expect.objectContaining({ registrationNumber: "R123456", publicRegisterUrl: "https://college-ic.ca/register" })]);
    // Anonymous visitors never see evidence or review notes.
    expect(await asAnon((tx) => raw(tx).execute("select count(*)::int as n from verification_checks" as never))).toMatchObject([{ n: 0 }]);
    expect(await asAnon((tx) => raw(tx).execute("select count(*)::int as n from documents" as never))).toMatchObject([{ n: 0 }]);
    // A verified licence can no longer be edited or removed by the professional.
    await expect(asP((tx) => raw(tx).execute("delete from registrations" as never))).rejects.toSatisfy(pgError(/verified_locked/));
  });

  it("professionals can only be put on cases in countries they are approved for", async () => {
    const caCase = await asAdmin((tx) => cs.openCase(tx, admin, { clientEmail: "client@example.test", countryIso: "CA" }));
    const deCase = await asAdmin((tx) => cs.openCase(tx, admin, { clientEmail: "client@example.test", countryIso: "DE" }));
    await asAdmin((tx) => cs.assignCase(tx, admin, caCase.id, P));
    await expect(asAdmin((tx) => cs.assignCase(tx, admin, deCase.id, P))).rejects.toThrow("not_verified_for_country");
    const proActor = { userId: P, roles: ["client", "immigration_professional"] as never };
    expect((await as(P, ["client", "immigration_professional"], (tx) => cs.listCases(tx))).map((c) => c.id)).toEqual([caCase.id]);
    await as(P, ["client", "immigration_professional"], (tx) => cs.addNote(tx, proActor, caCase.id, { body: "Reviewed eligibility", isInternal: true }));
  });

  it("suspension removes the role, the listing and every case assignment", async () => {
    await expect(asComp((tx) => pro.decide(tx, comp, profId, "suspended"))).rejects.toThrow("notes_required");
    await asComp((tx) => pro.decide(tx, comp, profId, "suspended", "Licence lapsed"));
    expect(await asAnon((tx) => pro.listDirectory(tx))).toEqual([]);
    const [a] = await owner`select count(*)::int as n from case_assignments where user_id = ${P} and ended_at is null`;
    expect(a!.n).toBe(0);
    const [role] = await owner`select count(*)::int as n from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${P} and r.key = 'immigration_professional'`;
    expect(role!.n).toBe(0);
    // The role cannot be granted to someone who is not verified.
    await expect(asAdmin((tx) => raw(tx).execute(`insert into user_roles (user_id, role_id) select '${P2}', id from roles where key = 'immigration_professional'` as never))).rejects.toSatisfy(pgError(/professional_not_verified/));
  });
});
