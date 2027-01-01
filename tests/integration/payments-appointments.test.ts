import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import * as ap from "@/modules/appointments/service";
import { TestGateway } from "@/modules/payments/gateway";
import * as pay from "@/modules/payments/service";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const ADMIN = "00000000-0000-4000-8000-0000000000a1";
const PRO = "00000000-0000-4000-8000-0000000000a2";
const C1 = "00000000-0000-4000-8000-0000000000a3";
const C2 = "00000000-0000-4000-8000-0000000000a4";
const FIN = "00000000-0000-4000-8000-0000000000a5";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
type Tx = never;
const as = <T>(userId: string | null, roles: string[], fn: (tx: Tx) => Promise<T>): Promise<T> => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);
const gw = new TestGateway();
let proId = "";
let c1Id = "";
let invId = "";
// Saturday 2 Jan 2027, 06:00 UTC (09:30 in Tehran)
const NOW = new Date("2027-01-02T06:00:00Z");

d("payments and appointments", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, ADMIN, "admin@example.test", "platform_admin");
    await createUser(owner, PRO, "pro@example.test", "immigration_professional");
    await createUser(owner, C1, "c1@example.test", "client");
    await createUser(owner, C2, "c2@example.test", "client");
    await createUser(owner, FIN, "fin@example.test", "finance_manager");
    await owner`insert into currencies (code, name, minor_units) values ('IRR', '{"en":"Rial"}', 0), ('EUR', '{"en":"Euro"}', 2) on conflict do nothing`;
    [{ id: proId }] = await owner`insert into professionals (user_id, slug, status, is_published, verified_at, verified_by) values (${PRO}, 'pro-one', 'verified', true, now(), ${ADMIN}) returning id` as unknown as [{ id: string }];
    [{ id: c1Id }] = await owner`insert into clients (user_id) values (${C1}) returning id` as unknown as [{ id: string }];
    await owner`insert into clients (user_id) values (${C2})`;
    [{ id: invId }] = await owner`insert into invoices (number, client_id, status, currency, subtotal, total, issued_at) values ('INV-1', ${c1Id}, 'issued', 'IRR', 5000000, 5000000, now()) returning id` as unknown as [{ id: string }];
    await owner`insert into invoices (number, client_id, status, currency, subtotal, total) values ('INV-2', ${c1Id}, 'draft', 'IRR', 100, 100)`;
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("a professional sets weekly hours and free slots follow Tehran time", async () => {
    await expect(as(PRO, ["immigration_professional"], (tx) => ap.addHours(tx, proId, { weekday: 1, start: "12:00", end: "10:00" }))).rejects.toThrow("invalid_input");
    await as(PRO, ["immigration_professional"], (tx) => ap.addHours(tx, proId, { weekday: 6, start: "10:00", end: "11:00" })); // Saturday
    await expect(as(C1, ["client"], (tx) => ap.addHours(tx, proId, { weekday: 7, start: "10:00", end: "11:00" }))).rejects.toThrow();
    const slots = await as(C1, ["client"], (tx) => ap.freeSlots(tx, proId, NOW, 7));
    // Today (Sat) 10:00 and 10:30 Tehran = 06:30 and 07:00 UTC; 06:30 is within 2h so skipped.
    expect(slots.map((s) => s.startsAt.toISOString())).toEqual(["2027-01-09T06:30:00.000Z", "2027-01-09T07:00:00.000Z"]);
  });

  it("clients book a free slot once; double booking is refused", async () => {
    const at = new Date("2027-01-09T06:30:00Z");
    const id = await as(C1, ["client"], (tx) => ap.requestAppointment(tx, C1, { professionalId: proId, startsAt: at }, NOW));
    await expect(as(C2, ["client"], (tx) => ap.requestAppointment(tx, C2, { professionalId: proId, startsAt: at }, NOW))).rejects.toThrow("slot_taken");
    const slots = await as(C2, ["client"], (tx) => ap.freeSlots(tx, proId, NOW, 7));
    expect(slots).toHaveLength(1);
    expect(await as(C2, ["client"], (tx) => ap.myAppointments(tx, NOW))).toEqual([]);
    const mine = await as(PRO, ["immigration_professional"], (tx) => ap.myAppointments(tx, NOW));
    expect(mine[0]).toMatchObject({ id, asProfessional: true, clientEmail: "c1@example.test", status: "requested" });
    // Clients cannot confirm their own booking; professionals can.
    await expect(as(C1, ["client"], (tx) => ap.setStatus(tx, C1, id!, "confirmed"))).rejects.toThrow("not_allowed");
    await as(PRO, ["immigration_professional"], (tx) => ap.setStatus(tx, PRO, id!, "confirmed", "https://meet.example.test/abc"));
    await expect(as(C2, ["client"], (tx) => ap.setStatus(tx, C2, id!, "cancelled"))).rejects.toThrow("not_found");
    await expect(as(C1, ["client"], (tx) => ap.setStatus(tx, C1, id!, "cancelled", "https://evil.example.test/x"))).rejects.toThrow("not_allowed");
    await as(C1, ["client"], (tx) => ap.setStatus(tx, C1, id!, "cancelled"));
    await expect(as(C1, ["client"], (tx) => ap.setStatus(tx, C1, id!, "confirmed"))).rejects.toThrow("not_allowed");
    expect(await as(C2, ["client"], (tx) => ap.freeSlots(tx, proId, NOW, 7))).toHaveLength(2);
  });

  it("a client pays an issued Rial invoice online; the callback is idempotent", async () => {
    const list = await as(C1, ["client"], (tx) => pay.myInvoices(tx));
    expect(list.map((i) => i.number)).toEqual(["INV-1"]);
    expect(await as(C2, ["client"], (tx) => pay.myInvoices(tx))).toEqual([]);
    await expect(as(C2, ["client"], (tx) => pay.startPayment(tx, gw, { invoiceId: invId, callbackUrl: "https://x.test/cb", actorId: C2 }))).rejects.toThrow("not_found");
    const s = await as(C1, ["client"], (tx) => pay.startPayment(tx, gw, { invoiceId: invId, callbackUrl: "https://x.test/cb", actorId: C1 }));
    const u = new URL(s.redirectUrl);
    const authority = u.searchParams.get("Authority")!;
    // A client cannot settle a payment themselves.
    await expect(as(C1, ["client"], (tx) => pay.completePayment(tx, gw, { authority, status: "OK" }))).rejects.toThrow();
    const r1 = await as(null, ["finance_manager"], (tx) => pay.completePayment(tx, gw, { authority, status: "OK" }));
    expect(r1.status).toBe("succeeded");
    const r2 = await as(null, ["finance_manager"], (tx) => pay.completePayment(tx, gw, { authority, status: "OK" }));
    expect(r2.status).toBe("succeeded");
    const [inv] = await owner`select status, amount_paid from invoices where id = ${invId}`;
    expect(inv).toMatchObject({ status: "paid", amount_paid: "5000000.00" });
    await expect(as(C1, ["client"], (tx) => pay.startPayment(tx, gw, { invoiceId: invId, callbackUrl: "https://x.test/cb", actorId: C1 }))).rejects.toThrow("not_payable");
  });

  it("cancelled payments leave the invoice open; finance records bank transfers", async () => {
    const [{ id }] = await owner`insert into invoices (number, client_id, status, currency, subtotal, total, issued_at) values ('INV-3', ${c1Id}, 'issued', 'EUR', 200, 200, now()) returning id` as never as [{ id: string }];
    await expect(as(C1, ["client"], (tx) => pay.startPayment(tx, gw, { invoiceId: id, callbackUrl: "https://x.test/cb", actorId: C1 }))).rejects.toThrow("currency_not_online");
    await expect(as(C1, ["client"], (tx) => pay.recordOfflinePayment(tx, C1, { invoiceId: id, amount: 50, reference: "x" }))).rejects.toThrow();
    await as(FIN, ["finance_manager"], (tx) => pay.recordOfflinePayment(tx, FIN, { invoiceId: id, amount: 50, reference: "bank 123" }));
    await expect(as(FIN, ["finance_manager"], (tx) => pay.recordOfflinePayment(tx, FIN, { invoiceId: id, amount: 500, reference: "" }))).rejects.toThrow("not_payable");
    const [inv] = await owner`select status, amount_paid from invoices where id = ${id}`;
    expect(inv).toMatchObject({ status: "partially_paid", amount_paid: "50.00" });
  });

  it("finance creates and issues a client invoice; clients cannot", async () => {
    await expect(as(C1, ["client"], (tx) => pay.createClientInvoice(tx, { userId: C1, roles: ["client"] }, { email: "c2@example.test", currency: "IRR", description: "Consultation", amount: 1000000, issue: true }))).rejects.toThrow();
    const r = await as(FIN, ["finance_manager"], (tx) => pay.createClientInvoice(tx, { userId: FIN, roles: ["finance_manager"] }, { email: "C2@example.test", currency: "IRR", description: "Consultation", amount: 1000000, issue: true }));
    expect(r.number).toMatch(/^INV-/);
    const mine = await as(C2, ["client"], (tx) => pay.myInvoices(tx));
    expect(mine.map((i) => i.number)).toEqual([r.number]);
    const all = await as(FIN, ["finance_manager"], (tx) => pay.listAllInvoices(tx, { userId: FIN, roles: ["finance_manager"] }));
    expect(all.find((i) => i.number === r.number)?.clientEmail).toBe("c2@example.test");
  });
});
