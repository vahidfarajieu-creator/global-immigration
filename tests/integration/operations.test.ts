import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import type { RoleKey } from "@/lib/rbac/roles";
import { parseStored, ASSISTANTS } from "@/modules/ai/assistants";
import * as tools from "@/modules/ai/assistants";
import type { Llm } from "@/modules/ai/llm";
import * as appt from "@/modules/appointments/service";
import { writeAudit } from "@/modules/compliance/audit";
import * as reg from "@/modules/compliance/registry";
import * as fin from "@/modules/finance/service";
import type { DbLike } from "@/modules/identity/types";
import * as msg from "@/modules/messaging/service";
import type { Gateway } from "@/modules/payments/gateway";
import * as pay from "@/modules/payments/service";
import * as mon from "@/modules/platform/monitoring";
import { clientFile, searchClients } from "@/modules/platform/records";
import { period, report, toCsv, workQueue } from "@/modules/platform/reports";
import { getSetting, setSetting } from "@/modules/platform/settings";
import { applyOverrides, approvedTranslations, saveTranslation } from "@/modules/platform/translations";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const U = { client: randomUUID(), other: randomUUID(), pro: randomUUID(), cw: randomUUID(), admin: randomUUID(), comp: randomUUID(), fin: randomUUID(), fin2: randomUUID(), hr: randomUUID(), employee: randomUUID(), editor: randomUUID() };
const ID = { client: randomUUID(), other: randomUUID(), pro: randomUUID(), org: randomUUID(), country: randomUUID(), kase: randomUUID() };

describe.skipIf(!hasDb)("operations: messages, finance, compliance, settings, assistants", () => {
  let owner: postgres.Sql;
  let app: ReturnType<typeof appDb>;
  const as = <T,>(userId: string | null, roles: RoleKey[], fn: (tx: DbLike) => Promise<T>) => withRequestContext(app.db, { userId, roles }, (tx) => fn(tx as unknown as DbLike));
  const who = (userId: string, ...roles: RoleKey[]) => ({ userId, roles });
  const FIN = who(U.fin, "finance_manager"), FIN2 = who(U.fin2, "finance_manager"), ADMIN = who(U.admin, "platform_admin"), COMP = who(U.comp, "compliance_admin");

  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    for (const [k, id, role] of [["client", U.client, "client"], ["other", U.other, "client"], ["pro", U.pro, "immigration_professional"], ["cw", U.cw, "caseworker"], ["admin", U.admin, "platform_admin"], ["comp", U.comp, "compliance_admin"], ["fin", U.fin, "finance_manager"], ["fin2", U.fin2, "finance_manager"], ["hr", U.hr, undefined], ["employee", U.employee, "client"], ["editor", U.editor, "content_editor"]] as const) {
      // The role guard only lets verified professionals hold that role; the test sets the role through the context instead.
      await createUser(owner, id, `${k}@example.test`, role === "immigration_professional" ? undefined : role);
      await owner`insert into profiles (user_id, display_name) values (${id}, ${k}) on conflict do nothing`;
    }
    await owner`insert into currencies (code, name, minor_units) values ('IRR', '{"en":"Rial"}', 0), ('EUR', '{"en":"Euro"}', 2) on conflict do nothing`;
    await owner`insert into countries (id, iso_code, region, default_currency) values (${ID.country}, 'CA', 'north_america', 'CAD')`;
    await owner`insert into clients (id, user_id) values (${ID.client}, ${U.client}), (${ID.other}, ${U.other})`;
    await owner`insert into professionals (id, user_id, slug, status, is_published, verified_at, verified_by) values (${ID.pro}, ${U.pro}, 'pro-x', 'verified', true, now(), ${U.comp})`;
    await owner`insert into organisations (id, type, legal_name, status, country_code) values (${ID.org}, 'employer', 'Acme', 'verified', 'IR')`;
    await owner`insert into organisation_members (organisation_id, user_id, member_role) values (${ID.org}, ${U.hr}, 'owner'), (${ID.org}, ${U.employee}, 'employee')`;
    await owner`insert into cases (id, reference, client_id, destination_country_id, status) values (${ID.kase}, 'GI-1', ${ID.client}, ${ID.country}, 'document_collection')`;
    await owner`insert into case_assignments (case_id, user_id, assignment_role) values (${ID.kase}, ${U.cw}, 'caseworker')`;
    app = appDb();
  }, 60_000);
  afterAll(async () => { await app?.client.end(); await owner?.end(); });

  // ---------- messages ----------
  it("keeps a case thread between the client, the assigned team and platform staff", async () => {
    const conv = await as(U.client, ["client"], async (tx) => { const c = await msg.caseConversation(tx, U.client, ID.kase); await msg.sendMessage(tx, U.client, c, "سلام"); return c; });
    expect(await as(U.cw, ["caseworker"], (tx) => msg.caseConversation(tx, U.cw, ID.kase))).toBe(conv);
    await as(U.cw, ["caseworker"], (tx) => msg.sendMessage(tx, U.cw, conv, "Hello"));
    const seen = await as(U.client, ["client"], (tx) => msg.getConversation(tx, conv));
    expect(seen!.messages.map((m) => m.body)).toEqual(["سلام", "Hello"]);
    expect(seen!.messages[1]!.fromStaff).toBe(true);
    expect(await as(U.other, ["client"], (tx) => msg.getConversation(tx, conv))).toBeNull();
    await expect(as(U.other, ["client"], (tx) => msg.sendMessage(tx, U.other, conv, "let me in"))).rejects.toMatchObject({ code: "not_found" });
    await expect(as(U.other, ["client"], (tx) => msg.caseConversation(tx, U.other, ID.kase))).rejects.toMatchObject({ code: "not_found" });
  });
  it("stops access when a caseworker leaves the case, even if they read it before", async () => {
    const [c] = await owner`select id from conversations where case_id = ${ID.kase}`;
    await owner`update case_assignments set ended_at = now() where user_id = ${U.cw}`;
    expect(await as(U.cw, ["caseworker"], (tx) => msg.getConversation(tx, c!.id))).toBeNull();
    await owner`update case_assignments set ended_at = null where user_id = ${U.cw}`;
  });
  it("counts unread messages, sends one notice per thread and clears both on reading", async () => {
    const [c] = await owner`select id from conversations where case_id = ${ID.kase}`;
    await as(U.cw, ["caseworker"], async (tx) => { await msg.sendMessage(tx, U.cw, c!.id, "two"); await msg.sendMessage(tx, U.cw, c!.id, "three"); });
    const [n] = await owner`select count(*)::int as n from notifications where user_id = ${U.client} and template_key = 'message' and read_at is null`;
    expect(n!.n).toBe(1);
    expect(await as(U.client, ["client"], (tx) => msg.unreadMessages(tx, U.client))).toBe(1);
    await as(U.client, ["client"], (tx) => msg.markRead(tx, U.client, c!.id));
    expect(await as(U.client, ["client"], (tx) => msg.unreadMessages(tx, U.client))).toBe(0);
    const [after] = await owner`select count(*)::int as n from notifications where user_id = ${U.client} and template_key = 'message' and read_at is null`;
    expect(after!.n).toBe(0);
  });
  it("sends enquiries to a listed professional only, and support to staff", async () => {
    const enq = await as(U.client, ["client"], (tx) => msg.startConversation(tx, U.client, { kind: "enquiry", professionalId: ID.pro, subject: "Question", body: "Do you work with Canada?" }));
    expect((await as(U.pro, ["immigration_professional"], (tx) => msg.listConversations(tx, U.pro))).map((c) => c.id)).toContain(enq);
    expect(await as(U.cw, ["caseworker"], (tx) => msg.getConversation(tx, enq))).toBeNull();
    const sup = await as(U.client, ["client"], (tx) => msg.startConversation(tx, U.client, { kind: "support", subject: "Help", body: "I can't upload" }));
    expect(await as(U.cw, ["caseworker"], (tx) => msg.getConversation(tx, sup))).not.toBeNull();
    expect(await as(U.pro, ["immigration_professional"], (tx) => msg.getConversation(tx, sup))).toBeNull();
    await owner`update professionals set is_published = false where id = ${ID.pro}`;
    await expect(as(U.other, ["client"], (tx) => msg.startConversation(tx, U.other, { kind: "enquiry", professionalId: ID.pro, subject: "Hi", body: "hello there" }))).rejects.toMatchObject({ code: "forbidden" });
    await owner`update professionals set is_published = true where id = ${ID.pro}`;
  });
  it("keeps an employer thread to HR and staff, and stops replies once closed", async () => {
    const c = await as(U.hr, [], (tx) => msg.startConversation(tx, U.hr, { kind: "employer", organisationId: ID.org, subject: "Permits", body: "Question about permits" }));
    expect(await as(U.employee, ["client"], (tx) => msg.getConversation(tx, c))).toBeNull();
    await expect(as(U.employee, ["client"], (tx) => msg.startConversation(tx, U.employee, { kind: "employer", organisationId: ID.org, subject: "x1", body: "me too" }))).rejects.toMatchObject({ code: "forbidden" });
    await as(U.admin, ["platform_admin"], (tx) => msg.setClosed(tx, U.admin, c, true));
    await expect(as(U.hr, [], (tx) => msg.sendMessage(tx, U.hr, c, "one more"))).rejects.toMatchObject({ code: "closed" });
  });
  it("never lets anyone change, delete or forge a sent message", async () => {
    const [m] = await owner`select m.id, m.conversation_id from messages m where sender_id = ${U.client} limit 1`;
    await as(U.client, ["client"], (tx) => tx.execute(`update messages set body = 'x' where id = '${m!.id}'` as never));
    await as(U.admin, ["platform_admin"], (tx) => tx.execute(`delete from messages where id = '${m!.id}'` as never));
    const [still] = await owner`select body from messages where id = ${m!.id}`;
    expect(still!.body).not.toBe("x");
    await expect(as(U.admin, ["platform_admin"], (tx) => tx.execute(`insert into messages (conversation_id, sender_id, body) values ('${m!.conversation_id}', '${U.client}', 'forged')` as never))).rejects.toSatisfy(pgError(/row-level security/));
  });

  // ---------- finance ----------
  let paymentId = "";
  it("adds tax, pays the invoice, and records commission and tax once", async () => {
    await as(U.admin, ["platform_admin"], async (tx) => { await setSetting(tx, ADMIN, "finance.commission_rate", 0.1); });
    const inv = await as(U.fin, ["finance_manager"], (tx) => pay.createClientInvoice(tx, FIN, { email: "client@example.test", currency: "IRR", description: "Consultation", amount: 1000000, issue: true, taxRate: 0.1, professionalId: ID.pro }));
    paymentId = await as(U.fin, ["finance_manager"], (tx) => pay.recordOfflinePayment(tx, U.fin, { invoiceId: inv.id, amount: 1100000, reference: "T-1" }));
    const [row] = await owner`select total, tax_total, status from invoices where id = ${inv.id}`;
    expect(row).toMatchObject({ total: "1100000.00", tax_total: "100000.00", status: "paid" });
    const [c] = await owner`select amount, status from commissions where payment_id = ${paymentId}`;
    expect(c).toMatchObject({ amount: "110000.00", status: "accrued" });
    expect(await as(U.fin, ["finance_manager"], (tx) => fin.accrueCommission(tx, paymentId))).toBeNull();
    const [t] = await owner`select count(*)::int as n from tax_records where invoice_id = ${inv.id}`;
    expect(t!.n).toBe(1);
    const doc = await as(U.client, ["client"], (tx) => fin.invoiceDocument(tx, inv.id));
    expect(doc!.billTo).toBe("client");
    expect(doc!.payments[0]!.reference).toBe("T-1");
    expect(await as(U.other, ["client"], (tx) => fin.invoiceDocument(tx, inv.id))).toBeNull();
    expect((await as(U.pro, ["immigration_professional"], (tx) => fin.listCommissions(tx, ID.pro))).length).toBe(1);
    expect((await as(U.client, ["client"], (tx) => fin.listCommissions(tx))).length).toBe(0);
  });
  it("needs two people for a refund and never returns more than was paid", async () => {
    await expect(as(U.client, ["client"], (tx) => fin.requestRefund(tx, who(U.client, "client"), { paymentId, amount: 1, reason: "please" }))).rejects.toThrow(/permission/i);
    await expect(as(U.fin, ["finance_manager"], (tx) => fin.requestRefund(tx, FIN, { paymentId, amount: 2_000_000, reason: "too much" }))).rejects.toMatchObject({ code: "refund_too_large" });
    const r = await as(U.fin, ["finance_manager"], (tx) => fin.requestRefund(tx, FIN, { paymentId, amount: 600_000, reason: "cancelled half" }));
    await expect(as(U.fin, ["finance_manager"], (tx) => fin.requestRefund(tx, FIN, { paymentId, amount: 600_000, reason: "again please" }))).rejects.toMatchObject({ code: "refund_too_large" });
    await expect(as(U.fin, ["finance_manager"], (tx) => fin.decideRefund(tx, FIN, r, true))).rejects.toMatchObject({ code: "second_person" });
    await expect(as(U.fin2, ["finance_manager"], (tx) => fin.completeRefund(tx, FIN2, r, "REF-1"))).rejects.toMatchObject({ code: "invalid_state" });
    await as(U.fin2, ["finance_manager"], (tx) => fin.decideRefund(tx, FIN2, r, true));
    await as(U.fin, ["finance_manager"], (tx) => fin.completeRefund(tx, FIN, r, "REF-1"));
    const [p] = await owner`select p.status, i.amount_paid from payments p join invoices i on i.id = p.invoice_id where p.id = ${paymentId}`;
    expect(p).toMatchObject({ status: "partially_refunded", amount_paid: "500000.00" });
    const [c] = await owner`select amount from commissions where payment_id = ${paymentId}`;
    expect(c!.amount).toBe("50000.00");
  });
  it("runs subscriptions through their period and ends cancelled ones", async () => {
    const plan = await as(U.admin, ["platform_admin"], (tx) => fin.addPlan(tx, ADMIN, { audience: "employer", name: { fa: "طرح پایه" }, amount: "5000000", currency: "IRR", interval: "monthly" }));
    const start = new Date("2027-01-31T10:00:00Z");
    const s = await as(U.admin, ["platform_admin"], (tx) => fin.startSubscription(tx, ADMIN, { planId: plan, organisationId: ID.org }, start));
    await expect(as(U.admin, ["platform_admin"], (tx) => fin.startSubscription(tx, ADMIN, { planId: plan, organisationId: ID.org }))).rejects.toMatchObject({ code: "duplicate" });
    expect((await as(U.hr, [], (tx) => fin.listSubscriptions(tx))).map((x) => x.id)).toEqual([s]);
    expect(await as(U.employee, ["client"], (tx) => fin.listSubscriptions(tx))).toEqual([]);
    const end1 = (await owner`select (current_period_end at time zone 'UTC')::date::text as e from subscriptions where id = ${s}`)[0]!.e as string;
    expect(end1).toBe("2027-02-28");
    await as(null, ["platform_admin"], (tx) => fin.rollSubscriptions(tx, new Date("2027-03-01T00:00:00Z")));
    await as(U.admin, ["platform_admin"], (tx) => fin.cancelSubscription(tx, ADMIN, s, true));
    await as(null, ["platform_admin"], (tx) => fin.rollSubscriptions(tx, new Date("2027-06-01T00:00:00Z")));
    expect((await owner`select status from subscriptions where id = ${s}`)[0]!.status).toBe("expired");
  });
  it("asks the gateway about payments whose browser never came back, and waits when it can't be reached", async () => {
    const inv = await as(U.fin, ["finance_manager"], (tx) => pay.createClientInvoice(tx, FIN, { email: "other@example.test", currency: "IRR", description: "Check", amount: 1000, issue: true }));
    let mode: "down" | "ok" = "down";
    const gw: Gateway = { name: "zarinpal", start: async () => ({ authority: "A1", redirectUrl: "https://x" }), verify: async () => { if (mode === "down") throw new Error("network"); return { ok: true, code: 100, refId: "R1" }; } };
    await as(U.other, ["client"], (tx) => pay.startPayment(tx, gw, { invoiceId: inv.id, callbackUrl: "https://x/cb", actorId: U.other }));
    const later = new Date(Date.now() + 3_600_000);
    await as(U.fin, ["finance_manager"], (tx) => fin.reconcile(tx, gw, later));
    expect((await owner`select status from payments where invoice_id = ${inv.id}`)[0]!.status).toBe("pending");
    mode = "ok";
    expect(await as(U.fin, ["finance_manager"], (tx) => fin.reconcile(tx, gw, later))).toMatchObject({ succeeded: 1 });
    expect((await owner`select status from invoices where id = ${inv.id}`)[0]!.status).toBe("paid");
  });
  it("books a longer service only when every half hour is free, and bills it once", async () => {
    const svc = await as(U.pro, ["immigration_professional"], (tx) => fin.addMyService(tx, U.pro, ID.pro, { title: { fa: "مشاورهٔ کامل" }, price: "2000000", durationMinutes: 60 }));
    await owner`insert into availability (professional_id, weekday, start_time, end_time, timezone) select ${ID.pro}, d, '09:00', '10:30', 'UTC' from generate_series(1,7) d`;
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const at = (h: string) => new Date(`${day}T${h}:00Z`);
    await expect(as(U.client, ["client"], (tx) => appt.requestAppointment(tx, U.client, { professionalId: ID.pro, startsAt: at("10:00"), serviceId: svc }))).rejects.toMatchObject({ code: "slot_taken" });
    const a = await as(U.client, ["client"], (tx) => appt.requestAppointment(tx, U.client, { professionalId: ID.pro, startsAt: at("09:00"), serviceId: svc }));
    await expect(as(U.other, ["client"], (tx) => appt.requestAppointment(tx, U.other, { professionalId: ID.pro, startsAt: at("09:30") }))).rejects.toMatchObject({ code: "slot_taken" });
    await as(U.cw, ["caseworker"], (tx) => appt.setStatus(tx, U.cw, a!, "confirmed"));
    const inv = await as(U.admin, ["platform_admin"], (tx) => fin.billAppointment(tx, ADMIN, a!));
    await expect(as(U.admin, ["platform_admin"], (tx) => fin.billAppointment(tx, ADMIN, a!))).rejects.toMatchObject({ code: "not_found" });
    expect((await as(U.pro, ["immigration_professional"], (tx) => fin.professionalInvoices(tx, ID.pro))).map((i) => i.id)).toContain(inv);
    const ics = appt.toIcs({ id: a!, startsAt: at("09:00"), endsAt: at("10:00"), status: "confirmed", meetingUrl: null }, { summary: "Consultation; part 1", description: "a,b\nc" });
    expect(ics).toContain("SUMMARY:Consultation\\; part 1");
    expect(ics).toContain("DESCRIPTION:a\\,b\\nc");
  });

  // ---------- settings, logs, compliance ----------
  it("limits settings to admins and shows visitors only the public ones", async () => {
    await expect(as(U.fin, ["finance_manager"], (tx) => setSetting(tx, FIN, "public.contact_phone", "1"))).rejects.toThrow(/permission/i);
    await as(U.admin, ["platform_admin"], (tx) => setSetting(tx, ADMIN, "public.contact_phone", "021"));
    expect(await as(null, [], (tx) => getSetting(tx, "public.contact_phone"))).toBe("021");
    expect(await as(null, [], (tx) => getSetting(tx, "finance.commission_rate"))).toBe(0);
  });
  it("verifies the audit chain and finds a changed row", async () => {
    await as(U.admin, ["platform_admin"], (tx) => writeAudit(tx, { actorId: U.admin, action: "test.row", entityType: "x", before: { a: "ی" }, after: { b: [1, 2] } }));
    const ok = await as(U.comp, ["compliance_admin"], (tx) => mon.verifyAuditChain(tx, COMP));
    expect(ok.brokenSeq).toBeNull();
    expect(ok.checked).toBeGreaterThan(5);
    await expect(as(U.admin, ["platform_admin"], (tx) => mon.verifyAuditChain(tx, ADMIN))).rejects.toThrow();
    await owner`alter table audit_logs disable trigger trg_audit_logs_no_update`;
    const [x] = await owner`update audit_logs set action = 'tampered' where action = 'test.row' returning seq`;
    expect((await as(U.comp, ["compliance_admin"], (tx) => mon.verifyAuditChain(tx, COMP))).brokenSeq).toBe(Number(x!.seq));
    await owner`update audit_logs set action = 'test.row' where seq = ${x!.seq}`;
    await owner`alter table audit_logs enable trigger trg_audit_logs_no_update`;
  });
  it("hides staff logs, compliance and finance tables from everyone else", async () => {
    for (const t of ["commissions", "subscriptions", "tax_records", "incident_records", "retention_policies", "compliance_reviews", "email_logs", "access_logs", "error_events", "page_views", "refunds", "legal_holds"]) {
      for (const [u, r] of [[null, []], [U.other, ["client"]], [U.editor, ["content_editor"]]] as [string | null, RoleKey[]][]) {
        const rows = (await as(u, r, (tx) => tx.execute(`select count(*)::int as n from ${t}` as never))) as unknown as { n: number }[];
        expect(rows[0]!.n, `${t} as ${r.join() || "visitor"}`).toBe(0);
      }
    }
  });
  it("records incidents forward only, and applies holds and retention", async () => {
    const i = await as(U.comp, ["compliance_admin"], (tx) => reg.openIncident(tx, COMP, { title: "Lost laptop", severity: "high", description: "A work laptop was lost", personalDataAffected: true, detectedAt: new Date(Date.now() - 1000) }));
    await as(U.comp, ["compliance_admin"], (tx) => reg.updateIncident(tx, COMP, i, { status: "resolved", note: "Wiped remotely" }));
    await expect(as(U.comp, ["compliance_admin"], (tx) => reg.updateIncident(tx, COMP, i, { status: "open", note: "again" }))).rejects.toMatchObject({ code: "invalid_state" });
    await expect(as(U.admin, ["platform_admin"], (tx) => reg.openIncident(tx, ADMIN, { title: "abc", severity: "low", description: "abcdef", personalDataAffected: false, detectedAt: new Date() }))).rejects.toThrow(/permission/i);
    await owner`insert into contact_enquiries (name, email, topic, message, locale, consent_privacy, created_at) values ('Old', 'o@example.test', 'general', 'old message', 'fa', true, now() - interval '400 days'), ('New', 'n@example.test', 'general', 'new message', 'fa', true, now())`;
    expect(await as(null, ["platform_admin"], (tx) => reg.applyRetention(tx))).toEqual({});
    await as(U.comp, ["compliance_admin"], (tx) => reg.setRetention(tx, COMP, { entityType: "contact_enquiry", retentionDays: 365, legalBasis: "Answered enquiries" }));
    expect(await as(null, ["platform_admin"], (tx) => reg.applyRetention(tx))).toEqual({ contact_enquiry: 1 });
    await expect(as(U.client, ["client"], (tx) => tx.execute("select app_apply_retention('access_log', now() - interval '60 days')" as never))).rejects.toSatisfy(pgError(/forbidden/));
    const h = await as(U.comp, ["compliance_admin"], (tx) => reg.placeHold(tx, COMP, { email: "client@example.test", reason: "Court request" }));
    await expect(as(U.comp, ["compliance_admin"], (tx) => reg.placeHold(tx, COMP, { email: "client@example.test", reason: "Court request" }))).rejects.toMatchObject({ code: "duplicate" });
    await as(U.comp, ["compliance_admin"], (tx) => reg.releaseHold(tx, COMP, h));
  });
  it("logs who opened a client file", async () => {
    expect((await as(U.admin, ["platform_admin"], (tx) => searchClients(tx, ADMIN, "client@"))).length).toBe(1);
    const f = await as(U.admin, ["platform_admin"], (tx) => clientFile(tx, ADMIN, ID.client, "1.2.3.4"));
    expect(f!.cases[0]!.reference).toBe("GI-1");
    expect((await owner`select count(*)::int as n from access_logs where resource_type = 'client' and resource_id = ${ID.client}`)[0]!.n).toBe(1);
    await expect(as(U.fin, ["finance_manager"], (tx) => searchClients(tx, FIN))).rejects.toThrow(/permission/i);
  });
  it("builds every report, and money reports only for finance staff", async () => {
    const p = period("2020-01-01", "2030-01-01");
    for (const k of (await import("@/modules/platform/reports")).REPORTS) await as(U.admin, ["platform_admin"], (tx) => report(tx, ADMIN, k, p));
    expect((await as(U.fin, ["finance_manager"], (tx) => report(tx, FIN, "revenue", p))).length).toBe(1);
    expect(await as(U.fin, ["finance_manager"], (tx) => report(tx, FIN, "cases", p))).toEqual([]);
    expect((await as(U.admin, ["platform_admin"], (tx) => workQueue(tx, ADMIN))).find((q) => q.key === "support")!.n).toBe(1);
    expect(toCsv(["a"], [["=1+1"], ['x"y'], [-5]])).toBe("\uFEFFa\r\n'=1+1\r\n\"x\"\"y\"\r\n-5\r\n");
  });
  it("shows a changed site text only after a person approved it", async () => {
    const base = { nav: { home: "Home {n}" } };
    const ED = who(U.editor, "content_editor");
    await expect(as(U.editor, ["content_editor"], (tx) => saveTranslation(tx, ED, base, { key: "nav.home", locale: "en", value: "Start" }))).rejects.toMatchObject({ code: "placeholders" });
    await as(U.editor, ["content_editor"], (tx) => saveTranslation(tx, ED, base, { key: "nav.home", locale: "en", value: "Start {n}", machine: true }));
    expect(await as(null, [], (tx) => approvedTranslations(tx, "en"))).toEqual([]);
    await as(U.editor, ["content_editor"], (tx) => saveTranslation(tx, ED, base, { key: "nav.home", locale: "en", value: "Start {n}" }));
    expect(applyOverrides(base, await as(null, [], (tx) => approvedTranslations(tx, "en")))).toEqual({ nav: { home: "Start {n}" } });
    expect(applyOverrides(base, [{ key: "nav.nope", value: "x" }, { key: "__proto__.polluted", value: "x" }])).toEqual(base);
  });

  // ---------- assistants ----------
  const model = (reply: string, seen: string[] = []): Llm => ({ provider: "test", model: "m", chat: async (m) => { seen.push(m.map((x) => x.content).join("\n")); return { text: reply }; } });
  it("summarises a case from facts, and sends nothing to a model without the client's consent", async () => {
    const CW = who(U.cw, "caseworker");
    await owner`insert into document_requests (case_id, requested_from_client_id, document_type, requested_by, due_at) values (${ID.kase}, ${ID.client}, 'passport', ${U.cw}, now() - interval '2 days')`;
    const seen: string[] = [];
    const a = await as(U.cw, ["caseworker"], async (tx) => tools.loadRun(tx, await tools.caseSummary(tx, CW, { caseId: ID.kase, locale: "fa" }, model("summary", seen))));
    expect(a!.mode).toBe("no_consent");
    expect(seen).toEqual([]);
    expect(a!.blocks.flatMap((b) => b.items.map((i) => i.k))).toContain("doc_overdue");
    await owner`insert into user_consents (user_id, consent_type, document_version, locale) values (${U.client}, 'ai_processing', '1', 'fa')`;
    const b = await as(U.cw, ["caseworker"], async (tx) => tools.loadRun(tx, await tools.caseSummary(tx, CW, { caseId: ID.kase, locale: "fa" }, model("summary", seen))));
    expect(b).toMatchObject({ mode: "generated", text: "summary" });
    expect(seen.length).toBe(1);
    await expect(as(U.pro, ["immigration_professional"], (tx) => tools.caseSummary(tx, who(U.pro, "immigration_professional"), { caseId: ID.kase, locale: "fa" }, null))).rejects.toMatchObject({ code: "not_found" });
    expect(await as(U.client, ["client"], (tx) => tools.loadRun(tx, b!.conversationId))).toBeNull();
  });
  it("drafts letters that wait for a check, and keeps blanks for the adviser", async () => {
    const id = await as(U.cw, ["caseworker"], (tx) => tools.draftLetter(tx, who(U.cw, "caseworker"), { caseId: ID.kase, template: "document_request", locale: "en", labels: { passport: "Passport" } }, model("Dear client, [date]")));
    const r = await as(U.cw, ["caseworker"], (tx) => tools.loadRun(tx, id));
    expect(r!.blocks[0]!.items[0]!.text).toContain("- Passport");
    const [q] = await owner`select reason, status from ai_review_queue where ai_message_id = ${r!.messageId}`;
    expect(q).toMatchObject({ reason: "draft_check", status: "pending" });
  });
  it("checks documents for the client, and answers the employer without naming staff to the model", async () => {
    const d = await as(U.client, ["client"], async (tx) => tools.loadRun(tx, await tools.documentCompleteness(tx, U.client, { caseId: ID.kase, locale: "fa" })));
    expect(d!.blocks[0]!.h).toBe("docs_missing");
    await expect(as(U.other, ["client"], (tx) => tools.documentCompleteness(tx, U.other, { caseId: ID.kase, locale: "fa" }))).rejects.toMatchObject({ code: "not_found" });
    const e = await as(U.hr, [], async (tx) => tools.loadRun(tx, await tools.employerAssistant(tx, U.hr, { organisationId: ID.org, locale: "en" }, model("x"))));
    expect(e!.blocks[1]!.items[0]).toMatchObject({ k: "no_permit_recorded", text: "employee" });
    await expect(as(U.employee, ["client"], (tx) => tools.employerAssistant(tx, U.employee, { organisationId: ID.org, locale: "en" }, null))).rejects.toMatchObject({ code: "forbidden" });
  });
  it("reports research gaps, translates only with a model, and respects the off switch", async () => {
    const ED = who(U.editor, "content_editor");
    const r = await as(U.editor, ["content_editor"], async (tx) => tools.loadRun(tx, await tools.routeResearch(tx, ED, { iso: "CA", locale: "fa" }, null)));
    expect(r!.blocks[1]!.items[0]!.k).toBe("no_routes");
    await expect(as(U.editor, ["content_editor"], (tx) => tools.translate(tx, ED, { text: "hello", to: "fa", locale: "fa" }, null))).rejects.toMatchObject({ code: "not_connected" });
    const seen: string[] = [];
    await as(U.editor, ["content_editor"], (tx) => tools.translate(tx, ED, { text: "Passport A1234567 is valid", to: "fa", locale: "fa" }, model("ok", seen)));
    expect(seen[0]).toContain("[passport]");
    expect(seen[0]).not.toContain("A1234567");
    await as(U.admin, ["platform_admin"], (tx) => setSetting(tx, ADMIN, "public.ai_disabled", ["translation"]));
    await expect(as(U.editor, ["content_editor"], (tx) => tools.translate(tx, ED, { text: "hello", to: "fa", locale: "fa" }, model("ok")))).rejects.toMatchObject({ code: "disabled" });
    expect(parseStored("plain")).toBeNull();
    expect(ASSISTANTS.length).toBe(9);
  });
});
