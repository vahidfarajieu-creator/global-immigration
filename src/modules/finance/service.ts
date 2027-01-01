import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { appointments, commissions, currencies, exchangeRates, invoiceItems, invoices, organisations, payments, pricingPlans, professionals, professionalServices, profiles, refunds, serviceCatalogue, subscriptions, taxRecords, users } from "@/db/schema";
import { assertCan, ForbiddenError, type Permission } from "@/lib/rbac/permissions";
import { money, requireFinance } from "@/modules/employer/service";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";
import type { Gateway } from "@/modules/payments/gateway";
import { completePayment } from "@/modules/payments/service";
import { getSetting, type Actor } from "@/modules/platform/settings";

export class FinanceError extends Error {
  constructor(public code: "not_found" | "invalid_input" | "invalid_state" | "refund_too_large" | "second_person" | "duplicate") {
    super(code);
  }
}
const need = (a: Actor, p: Permission) => assertCan(a.roles, p);
function mapDb(e: unknown): never {
  const m = `${(e as Error)?.message ?? ""} ${(e as { cause?: Error })?.cause?.message ?? ""}`;
  if (m.includes("refund_too_large")) throw new FinanceError("refund_too_large");
  if (m.includes("refund_second_person") || m.includes("refunds_four_eyes")) throw new FinanceError("second_person");
  if (m.includes("refund_")) throw new FinanceError("invalid_state");
  if (m.includes("duplicate key")) throw new FinanceError("duplicate");
  throw e;
}

// ---------- Refunds: one person asks, another decides ----------

export async function requestRefund(db: DbLike, actor: Actor, input: { paymentId: string; amount: number; reason: string }) {
  need(actor, "payment:refund:request");
  const d = z.object({ paymentId: z.uuid(), amount: z.number().positive(), reason: z.string().trim().min(5).max(1000) }).parse(input);
  const id = randomUUID();
  try {
    await db.insert(refunds).values({ id, paymentId: d.paymentId, amount: money(d.amount), reason: d.reason, requestedBy: actor.userId, idempotencyKey: `refund:${id}` });
  } catch (e) {
    mapDb(e);
  }
  await writeAudit(db, { actorId: actor.userId, action: "refund.request", entityType: "refund", entityId: id, after: d });
  return id;
}

export async function decideRefund(db: DbLike, actor: Actor, refundId: string, approve: boolean) {
  need(actor, "payment:refund:approve");
  try {
    const r = await db.update(refunds).set({ status: approve ? "approved" : "rejected", approvedBy: actor.userId }).where(eq(refunds.id, refundId)).returning({ id: refunds.id });
    if (!r.length) throw new FinanceError("not_found");
  } catch (e) {
    if (e instanceof FinanceError) throw e;
    mapDb(e);
  }
  await writeAudit(db, { actorId: actor.userId, action: approve ? "refund.approve" : "refund.reject", entityType: "refund", entityId: refundId });
}

/** After the money was sent back (bank transfer or the gateway's own panel), finance records the reference. */
export async function completeRefund(db: DbLike, actor: Actor, refundId: string, reference: string) {
  requireFinance(actor);
  const ref = z.string().trim().min(3).max(190).parse(reference);
  const [r] = await db.select().from(refunds).where(eq(refunds.id, refundId));
  if (!r) throw new FinanceError("not_found");
  if (r.status !== "approved" && r.status !== "processing") throw new FinanceError("invalid_state");
  try {
    await db.update(refunds).set({ status: "succeeded", providerReference: ref }).where(eq(refunds.id, refundId));
  } catch (e) {
    mapDb(e);
  }
  const [p] = await db.select().from(payments).where(eq(payments.id, r.paymentId));
  const [sum] = await db.select({ n: sql<string>`coalesce(sum(${refunds.amount}),0)` }).from(refunds).where(and(eq(refunds.paymentId, r.paymentId), eq(refunds.status, "succeeded")));
  const full = Number(sum!.n) >= Number(p!.amount) - 0.001;
  await db.update(payments).set({ status: full ? "refunded" : "partially_refunded" }).where(eq(payments.id, r.paymentId));
  // The invoice shows what was kept: paid amount goes down; a fully returned invoice is closed as refunded.
  await db.execute(sql`update invoices set amount_paid = greatest(0, amount_paid - ${r.amount}),
    status = case when amount_paid - ${r.amount} <= 0 then 'refunded'::invoice_status else status end where id = ${p!.invoiceId}`);
  const [c] = await db.select().from(commissions).where(eq(commissions.paymentId, r.paymentId));
  if (c && c.status === "accrued") {
    const left = Math.max(0, Number(p!.amount) - Number(sum!.n));
    await db.update(commissions).set(full ? { status: "void", amount: "0" } : { amount: money(left * Number(c.rate)) }).where(eq(commissions.id, c.id));
  }
  await writeAudit(db, { actorId: actor.userId, action: "refund.complete", entityType: "refund", entityId: refundId, after: { ref, full } });
}

export async function listRefunds(db: DbLike, actor: Actor) {
  requireFinance(actor);
  return db.select({
    id: refunds.id, amount: refunds.amount, currency: payments.currency, reason: refunds.reason, status: refunds.status, requestedBy: refunds.requestedBy, createdAt: refunds.createdAt, reference: refunds.providerReference, invoiceNumber: invoices.number, invoiceId: invoices.id,
    requester: sql<string>`(select email from ${users} u where u.id = ${refunds.requestedBy})`, approver: sql<string | null>`(select email from ${users} u where u.id = ${refunds.approvedBy})`,
  }).from(refunds).innerJoin(payments, eq(payments.id, refunds.paymentId)).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).orderBy(desc(refunds.createdAt)).limit(200);
}

export async function refundablePayments(db: DbLike, actor: Actor) {
  requireFinance(actor);
  return db.select({ id: payments.id, amount: payments.amount, currency: payments.currency, provider: payments.provider, reference: payments.providerTrackingId, invoiceNumber: invoices.number, billTo: sql<string | null>`app_invoice_bill_to(${invoices.id})`, verifiedAt: payments.verifiedAt })
    .from(payments).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).where(inArray(payments.status, ["succeeded", "partially_refunded"])).orderBy(desc(payments.verifiedAt)).limit(200);
}

// ---------- Commission on payments for a professional's work ----------

/** Called after a payment succeeded. Does nothing when no rate is set or the invoice names no professional. */
export async function accrueCommission(db: DbLike, paymentId: string) {
  const rate = await getSetting(db, "finance.commission_rate");
  if (!rate) return null;
  const [p] = await db.select({ amount: payments.amount, currency: payments.currency, professionalId: invoices.professionalId, status: payments.status }).from(payments).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).where(eq(payments.id, paymentId));
  if (!p?.professionalId || p.status !== "succeeded") return null;
  const [c] = await db.insert(commissions).values({ professionalId: p.professionalId, paymentId, rate: rate.toFixed(4), amount: money(Number(p.amount) * rate), currency: p.currency }).onConflictDoNothing().returning({ id: commissions.id });
  return c?.id ?? null;
}

export async function listCommissions(db: DbLike, professionalId?: string) {
  return db.select({ id: commissions.id, rate: commissions.rate, amount: commissions.amount, currency: commissions.currency, status: commissions.status, paidOutAt: commissions.paidOutAt, createdAt: commissions.createdAt, paymentAmount: payments.amount, invoiceNumber: invoices.number, name: profiles.displayName, slug: professionals.slug })
    .from(commissions).innerJoin(payments, eq(payments.id, commissions.paymentId)).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).innerJoin(professionals, eq(professionals.id, commissions.professionalId)).leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(professionalId ? eq(commissions.professionalId, professionalId) : undefined).orderBy(desc(commissions.createdAt)).limit(200);
}

export async function settleCommission(db: DbLike, actor: Actor, id: string, status: "paid_out" | "void") {
  need(actor, "commission:manage");
  const r = await db.update(commissions).set({ status, paidOutAt: status === "paid_out" ? new Date() : null }).where(and(eq(commissions.id, id), eq(commissions.status, "accrued"))).returning({ id: commissions.id });
  if (!r.length) throw new FinanceError("invalid_state");
  await writeAudit(db, { actorId: actor.userId, action: `commission.${status}`, entityType: "commission", entityId: id });
}

// ---------- Services and prices ----------

const names = z.object({ fa: z.string().trim().min(2).max(200), en: z.string().trim().max(200).default("") }).transform((v) => ({ fa: v.fa, en: v.en || v.fa }));
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
const amount = z.coerce.number().min(0).max(1e14);
export const AUDIENCES = ["client", "professional", "employer"] as const;
export const INTERVALS = ["one_time", "monthly", "quarterly", "yearly"] as const;

/** Prices can be shown by finance staff and platform admins alike. */
function requirePricing(a: Actor) {
  need(a, "subscription:manage");
}

export async function addCatalogueService(db: DbLike, actor: Actor, input: { slug: string; title: { fa: string; en?: string }; description?: { fa?: string; en?: string }; isRegulatedAdvice: boolean }) {
  requirePricing(actor);
  const d = z.object({ slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,160}$/), title: names, description: z.object({ fa: z.string().trim().max(1000).default(""), en: z.string().trim().max(1000).default("") }).default({ fa: "", en: "" }), isRegulatedAdvice: z.boolean() }).parse(input);
  const id = randomUUID();
  try {
    await db.insert(serviceCatalogue).values({ id, ...d });
  } catch (e) {
    mapDb(e);
  }
  await writeAudit(db, { actorId: actor.userId, action: "service.create", entityType: "service", entityId: id, after: d });
  return id;
}

export async function addPlan(db: DbLike, actor: Actor, input: { serviceId?: string | null; audience: string; name: { fa: string; en?: string }; amount: string | number; currency: string; interval: string; features?: { fa: string; en: string }[] }) {
  requirePricing(actor);
  const d = z.object({ serviceId: z.uuid().nullish(), audience: z.enum(AUDIENCES), name: names, amount, currency, interval: z.enum(INTERVALS), features: z.array(z.object({ fa: z.string().max(200), en: z.string().max(200) })).max(20).default([]) }).parse(input);
  const [cur] = await db.select({ code: currencies.code }).from(currencies).where(eq(currencies.code, d.currency));
  if (!cur) throw new FinanceError("invalid_input");
  const id = randomUUID();
  await db.insert(pricingPlans).values({ id, serviceCatalogueId: d.serviceId ?? null, audience: d.audience, name: d.name, amount: money(d.amount), currency: d.currency, interval: d.interval, features: d.features });
  await writeAudit(db, { actorId: actor.userId, action: "price.create", entityType: "pricing_plan", entityId: id, after: d });
  return id;
}

export async function setActive(db: DbLike, actor: Actor, kind: "service" | "plan", id: string, active: boolean) {
  requirePricing(actor);
  const t = kind === "service" ? serviceCatalogue : pricingPlans;
  const r = await db.update(t).set({ isActive: active }).where(eq(t.id, id)).returning({ id: t.id });
  if (!r.length) throw new FinanceError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: `${kind === "service" ? "service" : "price"}.${active ? "show" : "hide"}`, entityType: kind === "service" ? "service" : "pricing_plan", entityId: id });
}

export async function listServices(db: DbLike) {
  return db.select().from(serviceCatalogue).orderBy(desc(serviceCatalogue.isActive), asc(serviceCatalogue.slug));
}
export async function listPlans(db: DbLike) {
  return db.select().from(pricingPlans).orderBy(desc(pricingPlans.isActive), asc(pricingPlans.audience), asc(pricingPlans.amount));
}

// ---------- Subscriptions ----------

const MONTHS = { monthly: 1, quarterly: 3, yearly: 12 } as const;
export function addMonths(d: Date, n: number) {
  const x = new Date(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()));
  return x;
}

export async function startSubscription(db: DbLike, actor: Actor, input: { planId: string; professionalId?: string | null; organisationId?: string | null }, now = new Date()) {
  need(actor, "subscription:manage");
  const [plan] = await db.select().from(pricingPlans).where(and(eq(pricingPlans.id, input.planId), eq(pricingPlans.isActive, true)));
  if (!plan) throw new FinanceError("not_found");
  if (plan.interval === "one_time") throw new FinanceError("invalid_input");
  const forPro = plan.audience === "professional" && input.professionalId;
  const forOrg = plan.audience === "employer" && input.organisationId;
  if (!forPro && !forOrg) throw new FinanceError("invalid_input");
  const subject = forPro ? eq(subscriptions.professionalId, input.professionalId!) : eq(subscriptions.organisationId, input.organisationId!);
  const [open] = await db.select({ id: subscriptions.id }).from(subscriptions).where(and(subject, inArray(subscriptions.status, ["active", "past_due", "trialing"])));
  if (open) throw new FinanceError("duplicate");
  const id = randomUUID();
  await db.insert(subscriptions).values({ id, pricingPlanId: plan.id, professionalId: forPro ? input.professionalId : null, organisationId: forOrg ? input.organisationId : null, status: "active", currentPeriodStart: now, currentPeriodEnd: addMonths(now, MONTHS[plan.interval]) });
  await writeAudit(db, { actorId: actor.userId, action: "subscription.start", entityType: "subscription", entityId: id, after: { planId: plan.id, professionalId: input.professionalId, organisationId: input.organisationId } });
  return id;
}

export async function cancelSubscription(db: DbLike, actor: Actor, id: string, atPeriodEnd: boolean) {
  need(actor, "subscription:manage");
  const r = await db.update(subscriptions).set(atPeriodEnd ? { cancelAtPeriodEnd: true } : { status: "cancelled" }).where(and(eq(subscriptions.id, id), inArray(subscriptions.status, ["active", "past_due", "trialing"]))).returning({ id: subscriptions.id });
  if (!r.length) throw new FinanceError("invalid_state");
  await writeAudit(db, { actorId: actor.userId, action: "subscription.cancel", entityType: "subscription", entityId: id, after: { atPeriodEnd } });
}

/** Daily job: starts the next period, or ends subscriptions that were cancelled. Billing stays a human decision at the finance desk. */
export async function rollSubscriptions(db: DbLike, now = new Date()) {
  const due = await db.select({ id: subscriptions.id, end: subscriptions.currentPeriodEnd, stop: subscriptions.cancelAtPeriodEnd, interval: pricingPlans.interval }).from(subscriptions).innerJoin(pricingPlans, eq(pricingPlans.id, subscriptions.pricingPlanId))
    .where(and(eq(subscriptions.status, "active"), lte(subscriptions.currentPeriodEnd, now)));
  for (const s of due) {
    if (s.stop || s.interval === "one_time") await db.update(subscriptions).set({ status: "expired" }).where(eq(subscriptions.id, s.id));
    else {
      let end = s.end, start = s.end;
      while (end <= now) { start = end; end = addMonths(end, MONTHS[s.interval]); }
      await db.update(subscriptions).set({ currentPeriodStart: start, currentPeriodEnd: end }).where(eq(subscriptions.id, s.id));
    }
  }
  return due.length;
}

export async function listSubscriptions(db: DbLike, filter: { professionalId?: string; organisationId?: string } = {}) {
  return db.select({ id: subscriptions.id, status: subscriptions.status, start: subscriptions.currentPeriodStart, end: subscriptions.currentPeriodEnd, stopping: subscriptions.cancelAtPeriodEnd, planName: pricingPlans.name, amount: pricingPlans.amount, currency: pricingPlans.currency, interval: pricingPlans.interval, orgName: organisations.legalName, professionalName: sql<string | null>`(select pr.display_name from ${professionals} p join ${profiles} pr on pr.user_id = p.user_id where p.id = ${subscriptions.professionalId})` })
    .from(subscriptions).innerJoin(pricingPlans, eq(pricingPlans.id, subscriptions.pricingPlanId)).leftJoin(organisations, eq(organisations.id, subscriptions.organisationId))
    .where(and(filter.professionalId ? eq(subscriptions.professionalId, filter.professionalId) : undefined, filter.organisationId ? eq(subscriptions.organisationId, filter.organisationId) : undefined))
    .orderBy(asc(subscriptions.currentPeriodEnd)).limit(200);
}

export async function subscribers(db: DbLike) {
  const pros = await db.select({ id: professionals.id, name: profiles.displayName, slug: professionals.slug }).from(professionals).leftJoin(profiles, eq(profiles.userId, professionals.userId)).where(and(eq(professionals.status, "verified"), isNull(professionals.deletedAt)));
  const orgs = await db.select({ id: organisations.id, name: organisations.legalName }).from(organisations).where(and(eq(organisations.status, "verified"), isNull(organisations.deletedAt)));
  return { pros, orgs };
}

// ---------- Exchange rates and tax ----------

export async function addExchangeRate(db: DbLike, actor: Actor, input: { base: string; quote: string; rate: string | number; source: string }, now = new Date()) {
  requireFinance(actor);
  const d = z.object({ base: currency, quote: currency, rate: z.coerce.number().positive().max(1e12), source: z.string().trim().min(2).max(300) }).refine((v) => v.base !== v.quote).parse(input);
  const known = await db.select({ code: currencies.code }).from(currencies).where(inArray(currencies.code, [d.base, d.quote]));
  if (known.length !== 2) throw new FinanceError("invalid_input");
  await db.insert(exchangeRates).values({ baseCurrency: d.base, quoteCurrency: d.quote, rate: String(d.rate), source: d.source, effectiveAt: now });
  await writeAudit(db, { actorId: actor.userId, action: "exchange_rate.add", entityType: "exchange_rate", after: d });
}
export async function latestRates(db: DbLike) {
  return db.selectDistinctOn([exchangeRates.baseCurrency, exchangeRates.quoteCurrency], { base: exchangeRates.baseCurrency, quote: exchangeRates.quoteCurrency, rate: exchangeRates.rate, source: exchangeRates.source, effectiveAt: exchangeRates.effectiveAt })
    .from(exchangeRates).orderBy(exchangeRates.baseCurrency, exchangeRates.quoteCurrency, desc(exchangeRates.effectiveAt));
}
export async function listCurrencies(db: DbLike) {
  return (await db.select({ code: currencies.code }).from(currencies).where(eq(currencies.isActive, true)).orderBy(asc(currencies.code))).map((c) => c.code);
}

/** Writes the tax line of an issued invoice, once. */
export async function recordTax(db: DbLike, invoiceId: string, now = new Date()) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!inv || Number(inv.taxTotal) <= 0 || inv.status === "draft") return;
  const [done] = await db.select({ id: taxRecords.id }).from(taxRecords).where(eq(taxRecords.invoiceId, invoiceId));
  if (done) return;
  await db.insert(taxRecords).values({ invoiceId, jurisdictionCode: "IR", taxType: "vat", rate: (Number(inv.taxTotal) / Number(inv.subtotal)).toFixed(4), taxableAmount: inv.subtotal, taxAmount: inv.taxTotal, periodDate: now.toISOString().slice(0, 10) });
}

// ---------- Receipts ----------

export async function invoiceDocument(db: DbLike, invoiceId: string) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!inv || inv.status === "draft") return null;
  const [b] = (await db.execute(sql`select app_invoice_bill_to(${invoiceId}) as name`)) as unknown as { name: string | null }[];
  const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
  const paid = await db.select({ id: payments.id, provider: payments.provider, amount: payments.amount, currency: payments.currency, status: payments.status, reference: sql<string | null>`coalesce(${payments.providerTrackingId}, case when ${payments.provider} = 'offline' then ${payments.providerReference} end)`, at: payments.verifiedAt })
    .from(payments).where(and(eq(payments.invoiceId, invoiceId), inArray(payments.status, ["succeeded", "refunded", "partially_refunded"]))).orderBy(asc(payments.verifiedAt));
  return { ...inv, billTo: b?.name ?? null, items, payments: paid };
}

// ---------- Reconciliation with the gateway ----------

export async function openGatewayPayments(db: DbLike, now = new Date()) {
  return db.select({ id: payments.id, provider: payments.provider, authority: payments.providerReference, amount: payments.amount, currency: payments.currency, createdAt: payments.createdAt, invoiceNumber: invoices.number })
    .from(payments).innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .where(and(inArray(payments.status, ["initiated", "pending"]), lt(payments.createdAt, new Date(now.getTime() - 30 * 60_000)))).orderBy(asc(payments.createdAt)).limit(200);
}

/**
 * Settles payments whose browser never came back from the bank page. The gateway is asked about each one, so money
 * that did arrive is credited and the rest is closed. Runs daily and from a button at the finance desk.
 */
export async function reconcile(db: DbLike, gw: Gateway, now = new Date()) {
  const open = (await openGatewayPayments(db, now)).filter((p) => p.provider === gw.name && p.authority);
  const out = { checked: open.length, succeeded: 0, failed: 0 };
  for (const p of open) {
    const r = await completePayment(db, gw, { authority: p.authority!, status: "OK" });
    if (r.status === "succeeded") out.succeeded++;
    else out.failed++;
  }
  return out;
}
export async function markReconciled(db: DbLike, actor: Actor, paymentId: string) {
  requireFinance(actor);
  const r = await db.update(payments).set({ reconciledAt: new Date() }).where(and(eq(payments.id, paymentId), eq(payments.status, "succeeded"), isNull(payments.reconciledAt))).returning({ id: payments.id });
  if (!r.length) throw new FinanceError("invalid_state");
  await writeAudit(db, { actorId: actor.userId, action: "payment.reconciled", entityType: "payment", entityId: paymentId });
}
export async function unreconciled(db: DbLike) {
  return db.select({ id: payments.id, provider: payments.provider, amount: payments.amount, currency: payments.currency, reference: payments.providerTrackingId, offlineReference: payments.providerReference, verifiedAt: payments.verifiedAt, invoiceNumber: invoices.number })
    .from(payments).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).where(and(eq(payments.status, "succeeded"), isNull(payments.reconciledAt))).orderBy(asc(payments.verifiedAt)).limit(200);
}

// ---------- A professional's own services ----------

export const DURATIONS = [30, 60, 90] as const;
export async function addMyService(db: DbLike, userId: string, professionalId: string, input: { title: { fa: string; en?: string }; price?: string | number | null; currency?: string; durationMinutes: number }) {
  const d = z.object({ title: names, price: z.preprocess((v) => (v === "" || v == null ? null : v), amount.nullable()), currency: currency.default("IRR"), durationMinutes: z.coerce.number().refine((n) => (DURATIONS as readonly number[]).includes(n)) }).parse(input);
  const id = randomUUID();
  await db.insert(professionalServices).values({ id, professionalId, title: d.title, price: d.price === null ? null : money(d.price), currency: d.price === null ? null : d.currency, durationMinutes: d.durationMinutes });
  await writeAudit(db, { actorId: userId, action: "professional.service.add", entityType: "professional_service", entityId: id, after: d });
  return id;
}
export async function setMyServiceActive(db: DbLike, userId: string, professionalId: string, id: string, active: boolean) {
  const r = await db.update(professionalServices).set({ isActive: active }).where(and(eq(professionalServices.id, id), eq(professionalServices.professionalId, professionalId))).returning({ id: professionalServices.id });
  if (!r.length) throw new FinanceError("not_found");
  await writeAudit(db, { actorId: userId, action: active ? "professional.service.show" : "professional.service.hide", entityType: "professional_service", entityId: id });
}
export async function servicesOf(db: DbLike, professionalId: string, onlyActive = true) {
  return db.select({ id: professionalServices.id, title: professionalServices.title, price: professionalServices.price, currency: professionalServices.currency, durationMinutes: professionalServices.durationMinutes, isActive: professionalServices.isActive })
    .from(professionalServices).where(and(eq(professionalServices.professionalId, professionalId), onlyActive ? eq(professionalServices.isActive, true) : undefined)).orderBy(desc(professionalServices.isActive), asc(professionalServices.createdAt));
}

/** Confirmed or completed consultations with a price that were not billed yet. */
export async function unbilledAppointments(db: DbLike, actor: Actor) {
  requireFinance(actor);
  if (!actor.roles.some((r) => r === "super_admin" || r === "platform_admin" || r === "compliance_admin")) return [];
  return db.select({ id: appointments.id, startsAt: appointments.startsAt, title: professionalServices.title, price: professionalServices.price, currency: professionalServices.currency, clientEmail: sql<string | null>`app_appointment_client_email(${appointments.id})`, professionalName: profiles.displayName })
    .from(appointments).innerJoin(professionalServices, eq(professionalServices.id, appointments.professionalServiceId)).innerJoin(professionals, eq(professionals.id, appointments.professionalId)).leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(and(inArray(appointments.status, ["confirmed", "completed"]), isNull(appointments.invoiceId), sql`${professionalServices.price} > 0`)).orderBy(asc(appointments.startsAt)).limit(100);
}
export async function billAppointment(db: DbLike, actor: Actor, appointmentId: string, now = new Date()) {
  const todo = (await unbilledAppointments(db, actor)).find((a) => a.id === appointmentId);
  if (!todo) throw new FinanceError("not_found");
  const [a] = await db.select({ clientId: appointments.clientId, professionalId: appointments.professionalId }).from(appointments).where(eq(appointments.id, appointmentId));
  const id = randomUUID();
  const title = (todo.title as { fa?: string }).fa ?? "";
  const rate = await getSetting(db, "finance.tax_rate");
  const subtotal = Number(todo.price);
  const tax = Number(money(subtotal * rate));
  await db.insert(invoices).values({ id, number: `INV-${now.getUTCFullYear()}-${id.slice(0, 8).toUpperCase()}`, clientId: a!.clientId, professionalId: a!.professionalId, currency: todo.currency!, subtotal: money(subtotal), taxTotal: money(tax), total: money(subtotal + tax), status: "draft" });
  await db.insert(invoiceItems).values({ invoiceId: id, description: title, quantity: "1", unitAmount: money(subtotal), taxRate: rate.toFixed(4), amount: money(subtotal) });
  await db.update(invoices).set({ status: "issued", issuedAt: now, dueAt: new Date(now.getTime() + 7 * 86_400_000) }).where(eq(invoices.id, id));
  await recordTax(db, id, now);
  await db.update(appointments).set({ invoiceId: id }).where(eq(appointments.id, appointmentId));
  await writeAudit(db, { actorId: actor.userId, action: "invoice.create", entityType: "invoice", entityId: id, after: { appointmentId, total: money(subtotal + tax), currency: todo.currency } });
  return id;
}
export async function professionalInvoices(db: DbLike, professionalId: string) {
  return db.select({ id: invoices.id, number: invoices.number, status: invoices.status, currency: invoices.currency, total: invoices.total, amountPaid: invoices.amountPaid, issuedAt: invoices.issuedAt }).from(invoices)
    .where(and(eq(invoices.professionalId, professionalId), sql`${invoices.status} <> 'draft'`)).orderBy(desc(invoices.issuedAt)).limit(200);
}
export { ForbiddenError };
