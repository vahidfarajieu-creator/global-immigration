import { boolean, check, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { id, timestamps } from "./_common";
import { region, requirementType, routeCategory, routeVersionStatus, ruleOperator, sourceType, verificationStatus } from "./enums";
import { users } from "./identity";

/**
 * Country records hold ONLY structural data (ISO code, region, publication flags).
 * All legal content lives in versioned route records with sources and reviews.
 * Nothing is shown as authoritative unless verification_status = 'verified'.
 */
export const countries = pgTable(
  "countries",
  {
    id: id(),
    isoCode: varchar("iso_code", { length: 2 }).notNull().unique(),
    region: region("region").notNull(),
    /** Localised names/profile text: { "fa": {...}, "en": {...} } */
    profile: jsonb("profile").notNull().default({}),
    defaultCurrency: varchar("default_currency", { length: 3 }).notNull(),
    isPublished: boolean("is_published").notNull().default(false),
    /** Regulated advice for this destination may only be offered once compliance has confirmed coverage. */
    adviceEnabled: boolean("advice_enabled").notNull().default(false),
    adviceEnabledBy: uuid("advice_enabled_by").references(() => users.id),
    verificationStatus: verificationStatus("verification_status").notNull().default("unverified"),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    assignedReviewerId: uuid("assigned_reviewer_id").references(() => users.id),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
);

/** Sub-national or supranational jurisdictions (e.g. Quebec, a US state, the EU/Schengen). */
export const jurisdictions = pgTable(
  "jurisdictions",
  {
    id: id(),
    countryId: uuid("country_id").notNull().references(() => countries.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 32 }).notNull(),
    name: jsonb("name").notNull(),
    level: varchar("level", { length: 32 }).notNull().default("national"),
    ...timestamps,
  },
  (t) => [uniqueIndex("jurisdictions_country_code_uq").on(t.countryId, t.code)],
);

export const authorities = pgTable(
  "authorities",
  {
    id: id(),
    countryId: uuid("country_id").notNull().references(() => countries.id, { onDelete: "cascade" }),
    jurisdictionId: uuid("jurisdiction_id").references(() => jurisdictions.id),
    name: jsonb("name").notNull(),
    officialUrl: text("official_url").notNull(),
    /** Must be an official government domain; enforced by source validation in the application. */
    urlDomainVerified: boolean("url_domain_verified").notNull().default(false),
    verificationStatus: verificationStatus("verification_status").notNull().default("unverified"),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("authorities_country_idx").on(t.countryId)],
);

export const immigrationRoutes = pgTable(
  "immigration_routes",
  {
    id: id(),
    countryId: uuid("country_id").notNull().references(() => countries.id, { onDelete: "cascade" }),
    jurisdictionId: uuid("jurisdiction_id").references(() => jurisdictions.id),
    authorityId: uuid("authority_id").references(() => authorities.id),
    slug: varchar("slug", { length: 160 }).notNull(),
    category: routeCategory("category").notNull(),
    officialName: text("official_name").notNull(),
    /** Points at the currently published version; history is preserved in route_versions. */
    currentVersionId: uuid("current_version_id"),
    isActive: boolean("is_active").notNull().default(true),
    assignedReviewerId: uuid("assigned_reviewer_id").references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex("routes_country_slug_uq").on(t.countryId, t.slug), index("routes_category_idx").on(t.category)],
);

/**
 * Immutable once published. Edits create a new version; old versions become `superseded`
 * and remain referenced by historic assessments (traceability requirement).
 */
export const routeVersions = pgTable(
  "route_versions",
  {
    id: id(),
    routeId: uuid("route_id").notNull().references(() => immigrationRoutes.id, { onDelete: "restrict" }),
    versionNumber: integer("version_number").notNull(),
    status: routeVersionStatus("status").notNull().default("draft"),
    /** Localised structured content: summary, processing, family, work rights, renewal, PR, citizenship, appeals. */
    content: jsonb("content").notNull().default({}),
    effectiveFrom: date("effective_from"),
    effectiveTo: date("effective_to"),
    verificationStatus: verificationStatus("verification_status").notNull().default("unverified"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => users.id),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    changeSummary: text("change_summary"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("route_versions_route_num_uq").on(t.routeId, t.versionNumber),
    check(
      "route_versions_publish_requires_verification",
      sql`${t.status} NOT IN ('published','superseded') OR (${t.verificationStatus} IN ('verified','outdated') AND ${t.verifiedBy} IS NOT NULL)`,
    ),
    check("route_versions_four_eyes", sql`${t.verifiedBy} IS NULL OR ${t.verifiedBy} <> ${t.createdBy}`),
  ],
);

export const routeRequirements = pgTable(
  "route_requirements",
  {
    id: id(),
    routeVersionId: uuid("route_version_id").notNull().references(() => routeVersions.id, { onDelete: "cascade" }),
    type: requirementType("type").notNull(),
    code: varchar("code", { length: 80 }).notNull(),
    description: jsonb("description").notNull(),
    isMandatory: boolean("is_mandatory").notNull().default(true),
    sourceId: uuid("source_id"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("route_requirements_version_code_uq").on(t.routeVersionId, t.code)],
);

/** Machine-evaluable rules. Each rule maps an assessment answer key to a condition tied to a requirement. */
export const eligibilityRules = pgTable(
  "eligibility_rules",
  {
    id: id(),
    routeVersionId: uuid("route_version_id").notNull().references(() => routeVersions.id, { onDelete: "cascade" }),
    requirementId: uuid("requirement_id").references(() => routeRequirements.id, { onDelete: "cascade" }),
    answerKey: varchar("answer_key", { length: 120 }).notNull(),
    operator: ruleOperator("operator").notNull(),
    value: jsonb("value"),
    /** Rules in the same group are AND-ed; groups are OR-ed. */
    groupKey: varchar("group_key", { length: 60 }).notNull().default("default"),
    isBlocking: boolean("is_blocking").notNull().default(true),
    explanation: jsonb("explanation").notNull(),
    ...timestamps,
  },
  (t) => [index("eligibility_rules_version_idx").on(t.routeVersionId)],
);

export const governmentFees = pgTable(
  "government_fees",
  {
    id: id(),
    routeVersionId: uuid("route_version_id").notNull().references(() => routeVersions.id, { onDelete: "cascade" }),
    label: jsonb("label").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    appliesTo: varchar("applies_to", { length: 60 }).notNull().default("main_applicant"),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
    sourceId: uuid("source_id").notNull(),
    ...timestamps,
  },
  (t) => [check("government_fees_amount_nonneg", sql`${t.amount} >= 0`)],
);

/** Official sources only. Each has a content hash so changes on the source page can be detected. */
export const routeSources = pgTable(
  "route_sources",
  {
    id: id(),
    countryId: uuid("country_id").notNull().references(() => countries.id, { onDelete: "cascade" }),
    routeVersionId: uuid("route_version_id").references(() => routeVersions.id, { onDelete: "set null" }),
    type: sourceType("type").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    publisher: text("publisher").notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }),
    contentSha256: varchar("content_sha256", { length: 64 }),
    verificationStatus: verificationStatus("verification_status").notNull().default("unverified"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => users.id),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("route_sources_country_idx").on(t.countryId), index("route_sources_version_idx").on(t.routeVersionId)],
);

export const routeReviews = pgTable("route_reviews", {
  id: id(),
  routeVersionId: uuid("route_version_id").notNull().references(() => routeVersions.id, { onDelete: "cascade" }),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id),
  decision: verificationStatus("decision").notNull(),
  notes: text("notes"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
});
