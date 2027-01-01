import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { invoiceItems, invoices, organisations, payments } from "@/db/schema";
import type { RoleKey } from "@/lib/rbac/roles";
import { invoiceInput, money, requireFinance } from "@/modules/employer/service";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";
import type { Gateway } from "./gateway";

/**
 * Invoice payments. Only Rial invoices are paid online (Iranian gateways settle in Rial); other currencies are
 * paid by bank transfer and recorded by finance. Callbacks are idempotent: a payment row is locked and settled once.
 */
export class PaymentError extends Error {
  constructor(public code: "not_found" | "not_payable" | "currency_not_online" | "gateway_failed" | "verify_failed") {
    super(code);
  }
}

/** Invoices the caller may see and pay (RLS decides which). */
export async function myInvoices(db: DbLike) {
  return db.select({ id: invoices.id, number: invoices.number, status: invoices.status, currency: invoices.currency, total: invoices.total, amountPaid: invoices.amountPaid, issuedAt: invoices.issuedAt, dueAt: invoices.dueAt })
    .from(invoices)
    .where(and(sql`${invoices.clientId} = app_client_id()`, sql`${invoices.status} <> 'draft'`))
    .orderBy(desc(invoices.issuedAt));
}

export function amountDue(inv: { total: string; amountPaid: string }) {
  return Math.max(0, Math.round(Number(inv.total) - Number(inv.amountPaid)));
}

/** Starts an online payment for an invoice visible to the caller. Returns the gateway URL to send the browser to. */
export async function startPayment(db: DbLike, gw: Gateway, input: { invoiceId: string; callbackUrl: string; actorId: string | null }) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId));
  if (!inv) throw new PaymentError("not_found");
  if (inv.status !== "issued" && inv.status !== "partially_paid") throw new PaymentError("not_payable");
  if (inv.currency !== "IRR") throw new PaymentError("currency_not_online");
  const due = amountDue(inv);
  if (due <= 0) throw new PaymentError("not_payable");
  let started;
  try {
    started = await gw.start({ amountRial: due, callbackUrl: input.callbackUrl, description: `Invoice ${inv.number}` });
  } catch {
    throw new PaymentError("gateway_failed");
  }
  const [p] = await db.insert(payments).values({
    invoiceId: inv.id, provider: gw.name, providerReference: started.authority, idempotencyKey: `${gw.name}:${started.authority}`,
    amount: String(due), currency: inv.currency, status: "initiated",
  }).returning({ id: payments.id });
  if (!p) throw new PaymentError("gateway_failed");
  await writeAudit(db, { actorId: input.actorId, action: "payment.start", entityType: "invoice", entityId: inv.id, after: { paymentId: p.id, amount: due } });
  return { paymentId: p.id, redirectUrl: started.redirectUrl };
}

/**
 * Gateway callback. Must run in a finance context (the callback has no logged-in user). Safe to call repeatedly.
 * Returns the invoice id and final payment status.
 */
export async function completePayment(db: DbLike, gw: Gateway, input: { authority: string; status: string }) {
  const rows = await db.execute<{ id: string }>(sql`select id from payments where provider = ${gw.name} and provider_reference = ${input.authority} for update`);
  const id = (rows as unknown as { id: string }[])[0]?.id;
  if (!id) throw new PaymentError("not_found");
  const [p] = await db.select().from(payments).where(eq(payments.id, id));
  if (!p) throw new PaymentError("not_found");
  if (p.status === "succeeded" || p.status === "failed" || p.status === "cancelled") return { invoiceId: p.invoiceId, status: p.status, refId: p.providerTrackingId };
  if (input.status !== "OK") {
    await db.update(payments).set({ status: "cancelled", rawCallback: { status: input.status } }).where(eq(payments.id, id));
    return { invoiceId: p.invoiceId, status: "cancelled" as const, refId: null };
  }
  // When the gateway can't be reached nothing is decided: the payment stays pending and the daily check asks again.
  const v = await gw.verify({ authority: input.authority, amountRial: Math.round(Number(p.amount)) }).catch(() => null);
  if (!v) {
    await db.update(payments).set({ status: "pending", rawCallback: { status: input.status, code: "unreachable" } }).where(eq(payments.id, id));
    return { invoiceId: p.invoiceId, status: "pending" as const, refId: null };
  }
  if (!v.ok) {
    await db.update(payments).set({ status: "failed", rawCallback: { status: input.status, code: v.code } }).where(eq(payments.id, id));
    return { invoiceId: p.invoiceId, status: "failed" as const, refId: null };
  }
  const refId = "refId" in v ? v.refId ?? null : null;
  await db.update(payments).set({
    status: "succeeded", verifiedAt: new Date(), providerTrackingId: refId, maskedPan: "cardPan" in v ? v.cardPan ?? null : null,
    rawCallback: { status: input.status, code: v.code },
  }).where(eq(payments.id, id));
  await db.execute(sql`update invoices set amount_paid = amount_paid + ${p.amount},
    status = case when amount_paid + ${p.amount} >= total then 'paid'::invoice_status else 'partially_paid'::invoice_status end
    where id = ${p.invoiceId}`);
  await (await import("@/modules/finance/service")).accrueCommission(db, id);
  await writeAudit(db, { actorId: null, action: "payment.succeeded", entityType: "invoice", entityId: p.invoiceId, after: { paymentId: id, amount: p.amount, refId } });
  return { invoiceId: p.invoiceId, status: "succeeded" as const, refId };
}

/** Finance records an offline payment (bank transfer, cash at the office). */
export async function recordOfflinePayment(db: DbLike, actorId: string, input: { invoiceId: string; amount: number; reference: string }) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId));
  if (!inv || !["issued", "partially_paid"].includes(inv.status)) throw new PaymentError("not_payable");
  if (!(input.amount > 0) || input.amount > Number(inv.total) - Number(inv.amountPaid) + 0.001) throw new PaymentError("not_payable");
  const ref = input.reference.trim().slice(0, 190);
  const [p] = await db.insert(payments).values({
    invoiceId: inv.id, provider: "offline", providerReference: ref || null, idempotencyKey: `offline:${crypto.randomUUID()}`,
    amount: String(input.amount), currency: inv.currency, status: "succeeded", verifiedAt: new Date(),
  }).returning({ id: payments.id });
  if (!p) throw new PaymentError("not_payable");
  await db.execute(sql`update invoices set amount_paid = amount_paid + ${String(input.amount)},
    status = case when amount_paid + ${String(input.amount)} >= total then 'paid'::invoice_status else 'partially_paid'::invoice_status end
    where id = ${inv.id}`);
  await (await import("@/modules/finance/service")).accrueCommission(db, p.id);
  await writeAudit(db, { actorId, action: "payment.offline", entityType: "invoice", entityId: inv.id, after: { paymentId: p.id, amount: input.amount, ref } });
  return p.id;
}

export async function paymentsForInvoice(db: DbLike, invoiceId: string) {
  return db.select({ id: payments.id, provider: payments.provider, amount: payments.amount, currency: payments.currency, status: payments.status, refId: payments.providerTrackingId, createdAt: payments.createdAt })
    .from(payments).where(and(eq(payments.invoiceId, invoiceId), inArray(payments.status, ["succeeded", "refunded", "partially_refunded", "failed", "cancelled"])))
    .orderBy(desc(payments.createdAt));
}

// ---------- Finance desk ----------

/** Finance creates an invoice for a client (found by email) and may issue it at once. */
export async function createClientInvoice(db: DbLike, actor: { userId: string; roles: readonly RoleKey[] }, input: { email: string; currency: string; description: string; amount: string | number; issue: boolean; dueDays?: number; taxRate?: number; professionalId?: string | null }, now = new Date()) {
  requireFinance(actor);
  const d = invoiceInput.parse({ currency: input.currency, dueDays: input.dueDays ?? 14, taxRate: input.taxRate ?? 0, items: [{ description: input.description, quantity: 1, unitAmount: input.amount }] });
  const rows = (await db.execute(sql`select app_finance_client_by_email(${input.email.trim()}) as id`)) as unknown as { id: string | null }[];
  const c = rows[0]?.id ? { id: rows[0].id } : null;
  if (!c) throw new PaymentError("not_found");
  const item = d.items[0]!;
  const subtotal = money(item.unitAmount);
  const tax = money(item.unitAmount * d.taxRate);
  const total = money(Number(subtotal) + Number(tax));
  const id = randomUUID();
  const number = `INV-${now.getUTCFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  await db.insert(invoices).values({
    id, number, clientId: c.id, professionalId: input.professionalId || null, currency: d.currency, subtotal, taxTotal: tax, total,
    status: "draft",
  });
  await db.insert(invoiceItems).values({ invoiceId: id, description: item.description, quantity: "1", unitAmount: subtotal, taxRate: d.taxRate.toFixed(4), amount: subtotal });
  // Lines can only be added while a draft, so issue afterwards.
  if (input.issue) {
    await db.update(invoices).set({ status: "issued", issuedAt: now, dueAt: new Date(now.getTime() + d.dueDays * 86_400_000) }).where(eq(invoices.id, id));
    await (await import("@/modules/finance/service")).recordTax(db, id, now);
  }
  await writeAudit(db, { actorId: actor.userId, action: "invoice.create", entityType: "invoice", entityId: id, after: { number, clientId: c.id, total, currency: d.currency, issued: input.issue } });
  return { id, number };
}

export async function listAllInvoices(db: DbLike, actor: { userId: string; roles: readonly RoleKey[] }) {
  requireFinance(actor);
  return db.select({
    id: invoices.id, number: invoices.number, status: invoices.status, currency: invoices.currency, total: invoices.total, amountPaid: invoices.amountPaid,
    issuedAt: invoices.issuedAt, createdAt: invoices.createdAt, clientEmail: sql<string | null>`app_invoice_client_email(${invoices.id})`, orgName: organisations.legalName,
  })
    .from(invoices)
    .leftJoin(organisations, eq(organisations.id, invoices.organisationId))
    .orderBy(desc(invoices.createdAt)).limit(200);
}
