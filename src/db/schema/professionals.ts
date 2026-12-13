import { boolean, check, date, index, integer, jsonb, numeric, pgTable, text, time, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { id, softDelete, timestamps } from "./_common";
import { appointmentStatus, professionalStatus, verificationCheckResult, verificationCheckType } from "./enums";
import { organisations, users } from "./identity";
import { countries, jurisdictions } from "./immigration";
import { cases, clients } from "./clients";

export const professionals = pgTable(
  "professionals",
  {
    id: id(),
    userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "restrict" }),
    firmOrganisationId: uuid("firm_organisation_id").references(() => organisations.id),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    bio: jsonb("bio").notNull().default({}),
    specialisms: jsonb("specialisms").notNull().default([]),
    status: professionalStatus("status").notNull().default("registered"),
    /** Only true after a human compliance admin approves all mandatory verification checks. */
    isPublished: boolean("is_published").notNull().default(false),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => users.id),
    ...timestamps,
    ...softDelete,
  },
  (t) => [
    check(
      "professionals_publish_requires_verification",
      sql`${t.isPublished} = false OR (${t.status} = 'verified' AND ${t.verifiedBy} IS NOT NULL)`,
    ),
  ],
);

export const qualifications = pgTable("qualifications", {
  id: id(),
  professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  institution: text("institution").notNull(),
  countryCode: varchar("country_code", { length: 2 }),
  awardedOn: date("awarded_on"),
  evidenceDocumentId: uuid("evidence_document_id"),
  ...timestamps,
});

/** Regulatory registrations, e.g. a licensed immigration adviser number with the regulator of a given country. */
export const registrations = pgTable(
  "registrations",
  {
    id: id(),
    professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
    regulatorName: text("regulator_name").notNull(),
    registrationNumber: varchar("registration_number", { length: 120 }).notNull(),
    countryCode: varchar("country_code", { length: 2 }).notNull(),
    publicRegisterUrl: text("public_register_url"),
    validFrom: date("valid_from"),
    validTo: date("valid_to"),
    ...timestamps,
  },
  (t) => [uniqueIndex("registrations_uq").on(t.regulatorName, t.registrationNumber)],
);

/** Jurisdictions a professional is VERIFIED to act in. Case assignment checks this table. */
export const professionalJurisdictions = pgTable(
  "professional_jurisdictions",
  {
    id: id(),
    professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
    countryId: uuid("country_id").notNull().references(() => countries.id),
    jurisdictionId: uuid("jurisdiction_id").references(() => jurisdictions.id),
    registrationId: uuid("registration_id").references(() => registrations.id),
    scope: jsonb("scope").notNull().default([]),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => users.id),
    validTo: date("valid_to"),
    ...timestamps,
  },
  (t) => [uniqueIndex("professional_jurisdictions_uq").on(t.professionalId, t.countryId, t.jurisdictionId)],
);

export const professionalServices = pgTable("professional_services", {
  id: id(),
  professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
  serviceCatalogueId: uuid("service_catalogue_id"),
  countryId: uuid("country_id").references(() => countries.id),
  title: jsonb("title").notNull(),
  description: jsonb("description").notNull().default({}),
  price: numeric("price", { precision: 14, scale: 2 }),
  currency: varchar("currency", { length: 3 }),
  durationMinutes: integer("duration_minutes"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const professionalLanguages = pgTable(
  "professional_languages",
  {
    id: id(),
    professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
    languageCode: varchar("language_code", { length: 10 }).notNull(),
    proficiency: varchar("proficiency", { length: 16 }).notNull(),
  },
  (t) => [uniqueIndex("professional_languages_uq").on(t.professionalId, t.languageCode)],
);

export const availability = pgTable("availability", {
  id: id(),
  professionalId: uuid("professional_id").notNull().references(() => professionals.id, { onDelete: "cascade" }),
  /** ISO weekday: 1 = Monday ... 7 = Sunday. */
  weekday: integer("weekday").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull(),
  validFrom: date("valid_from"),
  validTo: date("valid_to"),
  ...timestamps,
});

export const verificationChecks = pgTable(
  "verification_checks",
  {
    id: id(),
    professionalId: uuid("professional_id").references(() => professionals.id, { onDelete: "cascade" }),
    organisationId: uuid("organisation_id").references(() => organisations.id, { onDelete: "cascade" }),
    type: verificationCheckType("type").notNull(),
    result: verificationCheckResult("result").notNull().default("pending"),
    evidenceDocumentId: uuid("evidence_document_id"),
    reviewerId: uuid("reviewer_id").references(() => users.id),
    notes: text("notes"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("verification_checks_prof_idx").on(t.professionalId),
    check("verification_checks_subject", sql`${t.professionalId} IS NOT NULL OR ${t.organisationId} IS NOT NULL`),
  ],
);

export const appointments = pgTable(
  "appointments",
  {
    id: id(),
    professionalId: uuid("professional_id").notNull().references(() => professionals.id),
    clientId: uuid("client_id").notNull().references(() => clients.id),
    caseId: uuid("case_id").references(() => cases.id),
    professionalServiceId: uuid("professional_service_id").references(() => professionalServices.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: appointmentStatus("status").notNull().default("requested"),
    meetingUrl: text("meeting_url"),
    invoiceId: uuid("invoice_id"),
    ...timestamps,
  },
  (t) => [
    index("appointments_prof_time_idx").on(t.professionalId, t.startsAt),
    index("appointments_client_idx").on(t.clientId),
    check("appointments_time_order", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);
