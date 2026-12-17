import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import type { ObjectStore } from "@/lib/server/files/storage";
import * as cs from "@/modules/cases/service";
import * as ds from "@/modules/documents/service";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const ADMIN = "00000000-0000-4000-8000-0000000000e1";
const CW = "00000000-0000-4000-8000-0000000000e2";
const CW2 = "00000000-0000-4000-8000-0000000000e3";
const A = "00000000-0000-4000-8000-0000000000e4";
const B = "00000000-0000-4000-8000-0000000000e5";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
type Tx = never;
const as = <T>(userId: string, roles: string[], fn: (tx: Tx) => Promise<T>): Promise<T> => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);
const admin = { userId: ADMIN, roles: ["platform_admin"] as never };
const cw = { userId: CW, roles: ["caseworker"] as never };
const cw2 = { userId: CW2, roles: ["caseworker"] as never };
const ca = { userId: A, roles: ["client"] as never };
const cb = { userId: B, roles: ["client"] as never };
const asAdmin = <T>(fn: (tx: Tx) => Promise<T>) => as(ADMIN, ["platform_admin"], fn);
const asCw = <T>(fn: (tx: Tx) => Promise<T>) => as(CW, ["caseworker"], fn);
const asCw2 = <T>(fn: (tx: Tx) => Promise<T>) => as(CW2, ["caseworker"], fn);
const asA = <T>(fn: (tx: Tx) => Promise<T>) => as(A, ["client"], fn);
const asB = <T>(fn: (tx: Tx) => Promise<T>) => as(B, ["client"], fn);
const raw = (tx: Tx) => tx as unknown as ReturnType<typeof appDb>["db"];

class MemStore implements ObjectStore {
  kind = "local" as const;
  files = new Map<string, Buffer>();
  async put(k: string, b: Buffer) { this.files.set(k, b); }
  async get(k: string) { const b = this.files.get(k); if (!b) throw new Error("missing"); return b; }
  async remove(k: string) { this.files.delete(k); }
}
const store = new MemStore();
const clean = { store, scan: async () => ({ status: "clean" as const }), allowUnscanned: false };
const PDF = Buffer.concat([Buffer.from("%PDF-1.7\n"), randomBytes(200)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(100)]);

let caseId = "";
let reference = "";

d("cases and documents", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, ADMIN, "admin@example.test", "platform_admin");
    await createUser(owner, CW, "cw@example.test", "caseworker");
    await createUser(owner, CW2, "cw2@example.test", "caseworker");
    await createUser(owner, A, "a@example.test", "client");
    await createUser(owner, B, "b@example.test", "client");
    await owner`insert into countries (iso_code, region, default_currency) values ('CA', 'north_america', 'CAD'), ('DE', 'europe', 'EUR')`;
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("only case managers open cases; a client or caseworker cannot", async () => {
    await expect(asCw((tx) => cs.openCase(tx, cw, { clientEmail: "a@example.test", countryIso: "CA" }))).rejects.toThrow(/case:assign/);
    await expect(asA((tx) => cs.openCase(tx, ca, { clientEmail: "a@example.test", countryIso: "CA" }))).rejects.toThrow(/case:assign/);
    await expect(asAdmin((tx) => cs.openCase(tx, admin, { clientEmail: "nobody@example.test", countryIso: "CA" }))).rejects.toThrow("client_not_found");
    await expect(asAdmin((tx) => cs.openCase(tx, admin, { clientEmail: "a@example.test", countryIso: "ZZ" }))).rejects.toThrow("country_not_found");
    const c = await asAdmin((tx) => cs.openCase(tx, admin, { clientEmail: "A@Example.test", countryIso: "ca", priority: "high" }));
    caseId = c.id;
    reference = c.reference;
    expect(reference).toMatch(/^GI-\d{4}-[A-Z2-9]{6}$/);
    const [h] = await owner`select from_status, to_status from case_status_history where case_id = ${caseId}`;
    expect(h).toMatchObject({ from_status: null, to_status: "enquiry" });
    // A client cannot insert a case directly either: the database refuses.
    await expect(asA((tx) => raw(tx).execute(`insert into cases (reference, client_id, destination_country_id) select 'GI-X-1', c.id, k.id from clients c, countries k limit 1` as never))).rejects.toSatisfy(pgError(/case_staff_only|row-level security/));
  });

  it("caseworkers see only cases assigned to them", async () => {
    expect(await asCw((tx) => cs.listCases(tx))).toEqual([]);
    await expect(asCw((tx) => cs.getCaseForStaff(tx, caseId))).rejects.toThrow("not_found");
    await expect(asAdmin((tx) => cs.assignCase(tx, admin, caseId, A))).rejects.toThrow("not_assignable");
    await asAdmin((tx) => cs.assignCase(tx, admin, caseId, CW));
    await expect(asAdmin((tx) => cs.assignCase(tx, admin, caseId, CW))).rejects.toThrow("already_assigned");
    expect((await asCw((tx) => cs.listCases(tx))).map((c) => c.reference)).toEqual([reference]);
    expect(await asCw2((tx) => cs.listCases(tx))).toEqual([]);
    // An assigned caseworker cannot assign others or move the case to another client.
    await expect(asCw((tx) => cs.assignCase(tx, cw, caseId, CW2))).rejects.toThrow(/case:assign/);
    await expect(asCw((tx) => raw(tx).execute(`insert into case_assignments (case_id, user_id, assignment_role) values ('${caseId}', '${CW2}', 'caseworker')` as never))).rejects.toSatisfy(pgError(/case_staff_only/));
    await expect(asCw((tx) => raw(tx).execute(`update cases set client_id = (select id from clients limit 1 offset 0), reference = 'GI-HACK' where id = '${caseId}'` as never))).rejects.toSatisfy(pgError(/case_staff_only/));
  });

  it("status follows the allowed steps and keeps an unchangeable history", async () => {
    await expect(asCw((tx) => cs.changeStatus(tx, cw, caseId, "submitted"))).rejects.toThrow("invalid_transition");
    await expect(asCw((tx) => cs.changeStatus(tx, cw, caseId, "on_hold"))).rejects.toThrow("reason_required");
    await asCw((tx) => cs.changeStatus(tx, cw, caseId, "onboarding"));
    await asCw((tx) => cs.changeStatus(tx, cw, caseId, "document_collection"));
    await expect(asCw2((tx) => cs.changeStatus(tx, cw2, caseId, "in_preparation"))).rejects.toThrow("not_found");
    await expect(asAdmin((tx) => raw(tx).execute(`update case_status_history set reason = 'x' where case_id = '${caseId}'` as never))).rejects.toSatisfy(pgError(/record_immutable/));
    const c = await asCw((tx) => cs.getCaseForStaff(tx, caseId));
    expect(c.case.status).toBe("document_collection");
    expect(c.history.map((h) => h.toStatus)).toEqual(["document_collection", "onboarding", "enquiry"]);
  });

  it("internal notes and hidden tasks never reach the client", async () => {
    await asCw((tx) => cs.addNote(tx, cw, caseId, { body: "Internal: check funds", isInternal: true }));
    await asCw((tx) => cs.addNote(tx, cw, caseId, { body: "Please gather your bank statements", isInternal: false }));
    await asCw((tx) => cs.addTask(tx, cw, caseId, { title: "Review eligibility", visibleToClient: false }));
    await asCw((tx) => cs.addTask(tx, cw, caseId, { title: "Upload passport", visibleToClient: true, dueAt: "2027-02-01" }));
    await asCw((tx) => cs.addDeadline(tx, cw, caseId, { label: "Biometrics appointment", dueAt: "2027-03-01" }));
    const mine = await asA((tx) => cs.getMyCase(tx, A, reference));
    expect(mine.notes.map((n) => n.body)).toEqual(["Please gather your bank statements"]);
    expect(mine.tasks.map((t) => t.title)).toEqual(["Upload passport"]);
    expect(mine.deadlines).toHaveLength(1);
    // Even querying the tables directly, RLS hides the internal rows from the client.
    expect(await asA((tx) => raw(tx).execute("select count(*)::int as n from case_notes" as never))).toMatchObject([{ n: 1 }]);
    expect(await asA((tx) => raw(tx).execute("select count(*)::int as n from case_tasks" as never))).toMatchObject([{ n: 1 }]);
    // Another client sees nothing at all.
    await expect(asB((tx) => cs.getMyCase(tx, B, reference))).rejects.toThrow("not_found");
    expect(await asB((tx) => raw(tx).execute("select count(*)::int as n from cases" as never))).toMatchObject([{ n: 0 }]);
    // The client cannot write notes.
    await expect(asA((tx) => raw(tx).execute(`insert into case_notes (case_id, author_id, body, is_internal) values ('${caseId}', '${A}', 'x', false)` as never))).rejects.toSatisfy(pgError(/case_staff_only/));
  });

  it("uploads are type-checked, scanned, encrypted at rest and fulfil requests", async () => {
    const reqId = await asCw((tx) => ds.requestDocument(tx, cw, caseId, { documentType: "passport", instructions: "All pages" }));
    expect((await asA((tx) => cs.getMyCase(tx, A, reference))).requests[0]).toMatchObject({ status: "requested", documentType: "passport" });

    const base = { title: "My passport", documentType: "passport" as const, requestId: reqId };
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, clean, base, { name: "x.pdf", data: Buffer.alloc(0) }))).rejects.toThrow("empty");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, clean, base, { name: "x.exe", data: Buffer.from("MZ\x90\x00 not a pdf") }))).rejects.toThrow("unsupported_type");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, { ...clean, scan: async () => ({ status: "infected" as const, signature: "Eicar" }) }, base, { name: "x.pdf", data: PDF }))).rejects.toThrow("infected");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, { ...clean, scan: async () => ({ status: "error" as const, message: "down" }) }, base, { name: "x.pdf", data: PDF }))).rejects.toThrow("scan_unavailable");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, { store, scan: null, allowUnscanned: false }, base, { name: "x.pdf", data: PDF }))).rejects.toThrow("scan_unavailable");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, { ...clean, store: null }, base, { name: "x.pdf", data: PDF }))).rejects.toThrow("storage_unavailable");
    expect(store.files.size).toBe(0);

    const docId = await asA((tx) => ds.uploadMyDocument(tx, ca, clean, base, { name: "../../etc/passport scan.pdf", data: PDF }));
    expect(store.files.size).toBe(1);
    const [stored] = [...store.files.values()];
    expect(stored!.includes(PDF.subarray(0, 64))).toBe(false); // encrypted, not the original bytes
    const [v] = await owner`select original_filename, mime_type, scan_status, encryption_key_id from document_versions where document_id = ${docId}`;
    expect(v).toMatchObject({ mime_type: "application/pdf", scan_status: "clean", encryption_key_id: "hkdf-v1" });
    expect(v!.original_filename).not.toContain("/");
    const [r] = await owner`select status, fulfilled_by_document_id from document_requests where id = ${reqId}`;
    expect(r).toMatchObject({ status: "fulfilled", fulfilled_by_document_id: docId });

    const file = await asA((tx) => ds.readDocument(tx, ca, store, docId));
    expect(file.ok && file.data.equals(PDF)).toBe(true);
    expect(await asCw((tx) => ds.readDocument(tx, cw, store, docId))).toMatchObject({ ok: true, mime: "application/pdf" });
    expect(await asB((tx) => ds.readDocument(tx, cb, store, docId))).toEqual({ ok: false, code: "not_found" });
    expect(await asCw2((tx) => ds.readDocument(tx, cw2, store, docId))).toEqual({ ok: false, code: "not_found" });
    const logs = await owner`select user_id, granted from access_logs where resource_id = ${docId} order by created_at`;
    expect(logs.map((l) => [l.user_id, l.granted])).toEqual([[A, true], [CW, true], [B, false], [CW2, false]]);
  });

  it("another client cannot attach a document to someone else's case or request", async () => {
    await expect(asB((tx) => ds.uploadMyDocument(tx, cb, clean, { title: "Sneaky", documentType: "other", caseId }, { name: "a.png", data: PNG }))).rejects.toThrow("not_found");
    const [req] = await owner`select id from document_requests limit 1`;
    await expect(asB((tx) => ds.uploadMyDocument(tx, cb, clean, { title: "Sneaky", documentType: "other", requestId: req!.id }, { name: "a.png", data: PNG }))).rejects.toThrow("not_found");
  });

  it("review: rejection reopens the request, the client replaces the file, acceptance locks it", async () => {
    const [doc] = await owner`select id from documents limit 1`;
    const docId = doc!.id as string;
    await expect(asA((tx) => raw(tx).execute(`update documents set status = 'accepted' where id = '${docId}'` as never))).rejects.toSatisfy(pgError(/document_protected/));
    await expect(asCw((tx) => ds.reviewDocument(tx, cw, docId, "rejected"))).rejects.toThrow("reason_required");
    await asCw((tx) => ds.reviewDocument(tx, cw, docId, "rejected", "Photo page is blurred"));
    const mine = await asA((tx) => cs.getMyCase(tx, A, reference));
    expect(mine.requests[0]).toMatchObject({ status: "requested" });
    const reviews = await asA((tx) => ds.latestReviews(tx, [docId]));
    expect(reviews.get(docId)).toMatchObject({ decision: "rejected", comments: "Photo page is blurred" });

    await asA((tx) => ds.uploadMyDocument(tx, ca, clean, { title: "My passport", documentType: "passport", documentId: docId, requestId: mine.requests[0]!.id }, { name: "p.png", data: PNG }));
    const [v2] = await owner`select v.version_number, v.mime_type from documents d join document_versions v on v.id = d.current_version_id where d.id = ${docId}`;
    expect(v2).toMatchObject({ version_number: 2, mime_type: "image/png" });

    await asCw((tx) => ds.reviewDocument(tx, cw, docId, "accepted"));
    await expect(asA((tx) => ds.deleteMyDocument(tx, ca, docId))).rejects.toThrow("locked");
    await expect(asA((tx) => ds.uploadMyDocument(tx, ca, clean, { title: "xx", documentType: "passport", documentId: docId }, { name: "p.png", data: PNG }))).rejects.toThrow("locked");
    await expect(asCw((tx) => raw(tx).execute(`delete from document_reviews` as never))).rejects.toSatisfy(pgError(/record_immutable/));
    await expect(asCw2((tx) => ds.reviewDocument(tx, cw2, docId, "rejected", "no"))).rejects.toThrow("not_found");
  });

  it("files skipped by the scanner in development are marked so, never as clean; clients may remove their own", async () => {
    const id = await asA((tx) => ds.uploadMyDocument(tx, ca, { store, scan: null, allowUnscanned: true }, { title: "CV", documentType: "other" }, { name: "cv.pdf", data: PDF }));
    const [v] = await owner`select scan_status from document_versions v join documents d on d.current_version_id = v.id where d.id = ${id}`;
    expect(v!.scan_status).toBe("skipped");
    expect((await asA((tx) => ds.listMyDocuments(tx, A))).length).toBe(2);
    await asA((tx) => ds.deleteMyDocument(tx, ca, id));
    expect((await asA((tx) => ds.listMyDocuments(tx, A))).length).toBe(1);
    // Hard deletes are refused by the database, even for the owner.
    await expect(asA((tx) => raw(tx).execute(`delete from documents` as never))).rejects.toSatisfy(pgError(/document_protected/));
    const [gone] = await owner`select deleted_at from documents where id = ${id}`;
    expect(gone!.deleted_at).not.toBeNull();
  });

  it("ending an assignment removes the caseworker's access; closing needs a reason", async () => {
    const c = await asAdmin((tx) => cs.getCaseForStaff(tx, caseId));
    await asAdmin((tx) => cs.endAssignment(tx, admin, c.assignments[0]!.id));
    expect(await asCw((tx) => cs.listCases(tx))).toEqual([]);
    await expect(asAdmin((tx) => cs.changeStatus(tx, admin, caseId, "closed"))).rejects.toThrow("reason_required");
    await asAdmin((tx) => cs.changeStatus(tx, admin, caseId, "closed", "Client withdrew"));
    await expect(asAdmin((tx) => cs.changeStatus(tx, admin, caseId, "onboarding"))).rejects.toThrow("invalid_transition");
    await expect(asAdmin((tx) => cs.addTask(tx, admin, caseId, { title: "Late task" }))).rejects.toThrow("case_closed");
    expect((await asA((tx) => cs.listMyCases(tx, A)))[0]).toMatchObject({ status: "closed" });
  });
});
