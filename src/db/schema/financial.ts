import { boolean, check, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { id, timestamps } from "./_common";
import { billingInterval, invoiceStatus, paymentStatus, refundStatus, subscriptionStatus } from "./enums";
import { organisations, users } from "./identity";
import { cases, clients } from "./clients";
import { professionals } from "./professionals";

export const currencies = pgTable("currencies", {
  code: varchar("code", { length: 3 }).primaryKey(),
  name: jsonb("name").notNull(),
  /** Minor units used for display (IRR = 0). Amounts are stored as numeric(18,2) in major units. */
  minorUnits: integer("minor_units").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const exchangeRates = pgTable(
  "exchange_rates",
  {
    id: id(),
    baseCurrency: varchar("base_currency", { length: 3 }).notNull().references(() => currencies.code),
    quoteCurrency: varchar("quote_currency", { length: 3 }).notNull().references(() => currencies.code),
    rate: numeric("rate", { precision: 24, scale: 10 }).notNull(),
    source: text("source").notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("exchange_rates_uq").on(t.baseCurrency, t.quoteCurrency, t.effectiveAt), check("exchange_rates_positive", sql`${t.rate} > 0`)],
);

export const serviceCatalogue = pgTable("service_catalogue", {
  id: id(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  title: jsonb("title").notNull(),
  description: jsonb("description").notNull().default({}),
  isRegulatedAdvice: boolean("is_regulated_advice").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const pricingPlans = pgTable("pricing_plans", {
  id: id(),
  serviceCatalogueId: uuid("service_catalogue_id").references(() => serviceCatalogue.id),
  /** Subscriptions for professionals/employers use plans with audience set. */
  audience: varchar("audience", { length: 32 }).notNull(),
  name: jsonb("name").notNull(),
  amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().references(() => currencies.code),
  interval: billingInterval("interval").notNull(),
  features: jsonb("features").notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: id(),
    pricingPlanId: uuid("pricing_plan_id").notNull().references(() => pricingPlans.id),
    professionalId: uuid("professional_id").references(() => professionals.id),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    status: subscriptionStatus("status").notNull(),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    ...timestamps,
  },
  (t) => [check("subscriptions_subject", sql`${t.professionalId} IS NOT NULL OR ${t.organisationId} IS NOT NULL`)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    number: varchar("number", { length: 40 }).notNull().unique(),
    clientId: uuid("client_id").references(() => clients.id),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    caseId: uuid("case_id").references(() => cases.id),
    professionalId: uuid("professional_id").references(() => professionals.id),
    status: invoiceStatus("status").notNull().default("draft"),
    currency: varchar("currency", { length: 3 }).notNull().references(() => currencies.code),
    subtotal: numeric("subtotal", { precision: 18, scale: 2 }).notNull().default("0"),
    taxTotal: numeric("tax_total", { precision: 18, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 18, scale: 2 }).notNull().default("0"),
    amountPaid: numeric("amount_paid", { precision: 18, scale: 2 }).notNull().default("0"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("invoices_client_idx").on(t.clientId),
    index("invoices_org_idx").on(t.organisationId),
    check("invoices_bill_to", sql`${t.clientId} IS NOT NULL OR ${t.organisationId} IS NOT NULL`),
    check("invoices_totals", sql`${t.total} = ${t.subtotal} + ${t.taxTotal} AND ${t.amountPaid} >= 0`),
  ],
);

export const invoiceItems = pgTable("invoice_items", {
  id: id(),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull().default("1"),
  unitAmount: numeric("unit_amount", { precision: 18, scale: 2 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 6, scale: 4 }).notNull().default("0"),
  amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
  serviceCatalogueId: uuid("service_catalogue_id").references(() => serviceCatalogue.id),
});

/**
 * No card data is ever stored. Payments are redirect-based through the gateway; we keep only
 * the gateway's authority/reference IDs. `idempotency_key` prevents double-processing of callbacks.
 */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    invoiceId: uuid("invoice_id").notNull().references(() => invoices.id),
    provider: varchar("provider", { length: 40 }).notNull(),
    providerReference: varchar("provider_reference", { length: 200 }),
    providerTrackingId: varchar("provider_tracking_id", { length: 200 }),
    idempotencyKey: varchar("idempotency_key", { length: 120 }).notNull().unique(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().references(() => currencies.code),
    status: paymentStatus("status").notNull().default("initiated"),
    maskedPan: varchar("masked_pan", { length: 32 }),
    rawCallback: jsonb("raw_callback"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("payments_provider_ref_uq").on(t.provider, t.providerReference),
    index("payments_invoice_idx").on(t.invoiceId),
    check("payments_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const refunds = pgTable(
  "refunds",
  {
    id: id(),
    paymentId: uuid("payment_id").notNull().references(() => payments.id),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    status: refundStatus("status").notNull().default("requested"),
    requestedBy: uuid("requested_by").notNull().references(() => users.id),
    approvedBy: uuid("approved_by").references(() => users.id),
    providerReference: varchar("provider_reference", { length: 200 }),
    idempotencyKey: varchar("idempotency_key", { length: 120 }).notNull().unique(),
    ...timestamps,
  },
  (t) => [check("refunds_amount_positive", sql`${t.amount} > 0`), check("refunds_four_eyes", sql`${t.approvedBy} IS NULL OR ${t.approvedBy} <> ${t.requestedBy}`)],
);

export const commissions = pgTable("commissions", {
  id: id(),
  professionalId: uuid("professional_id").notNull().references(() => professionals.id),
  paymentId: uuid("payment_id").notNull().references(() => payments.id),
  rate: numeric("rate", { precision: 6, scale: 4 }).notNull(),
  amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().references(() => currencies.code),
  status: varchar("status", { length: 24 }).notNull().default("accrued"),
  paidOutAt: timestamp("paid_out_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [uniqueIndex("commissions_payment_uq").on(t.paymentId)]);

export const taxRecords = pgTable("tax_records", {
  id: id(),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  jurisdictionCode: varchar("jurisdiction_code", { length: 16 }).notNull(),
  taxType: varchar("tax_type", { length: 32 }).notNull(),
  rate: numeric("rate", { precision: 6, scale: 4 }).notNull(),
  taxableAmount: numeric("taxable_amount", { precision: 18, scale: 2 }).notNull(),
  taxAmount: numeric("tax_amount", { precision: 18, scale: 2 }).notNull(),
  periodDate: date("period_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
