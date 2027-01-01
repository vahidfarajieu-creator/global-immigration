import { bigserial, date, index, primaryKey, jsonb, pgTable, text, timestamp, uuid, varchar, integer, boolean } from "drizzle-orm/pg-core";
import { id, timestamps } from "./_common";
import { dataRequestStatus, dataRequestType, incidentSeverity, incidentStatus } from "./enums";
import { organisations, users } from "./identity";

/**
 * Append-only. The application DB role has INSERT but not UPDATE/DELETE (see sql/0003_rls.sql).
 * Each row stores the hash of the previous row to make tampering detectable.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    seq: bigserial("seq", { mode: "number" }).primaryKey(),
    id: uuid("id").notNull().defaultRandom().unique(),
    actorId: uuid("actor_id"),
    actorRole: varchar("actor_role", { length: 40 }),
    organisationId: uuid("organisation_id"),
    action: varchar("action", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 60 }).notNull(),
    entityId: uuid("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ipAddress: varchar("ip_address", { length: 45 }),
    requestId: varchar("request_id", { length: 64 }),
    prevHash: varchar("prev_hash", { length: 64 }),
    rowHash: varchar("row_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_entity_idx").on(t.entityType, t.entityId), index("audit_logs_actor_idx").on(t.actorId, t.createdAt)],
);

/** Records every read of sensitive records (documents, case files, passport data). */
export const accessLogs = pgTable(
  "access_logs",
  {
    id: id(),
    userId: uuid("user_id"),
    resourceType: varchar("resource_type", { length: 60 }).notNull(),
    resourceId: uuid("resource_id").notNull(),
    action: varchar("action", { length: 32 }).notNull(),
    granted: boolean("granted").notNull(),
    reason: text("reason"),
    ipAddress: varchar("ip_address", { length: 45 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("access_logs_resource_idx").on(t.resourceType, t.resourceId)],
);

export const dataRequests = pgTable("data_requests", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id),
  type: dataRequestType("type").notNull(),
  status: dataRequestStatus("status").notNull().default("received"),
  details: text("details"),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  handledBy: uuid("handled_by").references(() => users.id),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  exportObjectKey: text("export_object_key"),
  ...timestamps,
});

export const retentionPolicies = pgTable("retention_policies", {
  id: id(),
  entityType: varchar("entity_type", { length: 60 }).notNull().unique(),
  retentionDays: integer("retention_days").notNull(),
  action: varchar("action", { length: 20 }).notNull().default("delete"),
  legalBasis: text("legal_basis").notNull(),
  ...timestamps,
});

export const legalHolds = pgTable("legal_holds", {
  id: id(),
  entityType: varchar("entity_type", { length: 60 }).notNull(),
  entityId: uuid("entity_id").notNull(),
  reason: text("reason").notNull(),
  placedBy: uuid("placed_by").notNull().references(() => users.id),
  releasedBy: uuid("released_by").references(() => users.id),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  ...timestamps,
});

export const incidentRecords = pgTable("incident_records", {
  id: id(),
  title: text("title").notNull(),
  severity: incidentSeverity("severity").notNull(),
  status: incidentStatus("status").notNull().default("open"),
  description: text("description").notNull(),
  affectedOrganisationId: uuid("affected_organisation_id").references(() => organisations.id),
  personalDataAffected: boolean("personal_data_affected").notNull().default(false),
  detectedAt: timestamp("detected_at", { withTimezone: true }).notNull(),
  containedAt: timestamp("contained_at", { withTimezone: true }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  ownerId: uuid("owner_id").references(() => users.id),
  timeline: jsonb("timeline").notNull().default([]),
  ...timestamps,
});

export const complianceReviews = pgTable("compliance_reviews", {
  id: id(),
  subjectType: varchar("subject_type", { length: 60 }).notNull(),
  subjectId: uuid("subject_id").notNull(),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id),
  outcome: varchar("outcome", { length: 32 }).notNull(),
  findings: text("findings"),
  nextReviewDue: timestamp("next_review_due", { withTimezone: true }),
  ...timestamps,
});

export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Unhandled server errors, without request bodies or personal data, for the security page. */
export const errorEvents = pgTable("error_events", {
  id: id(),
  path: varchar("path", { length: 300 }).notNull(),
  method: varchar("method", { length: 10 }).notNull(),
  message: varchar("message", { length: 500 }).notNull(),
  digest: varchar("digest", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("error_events_created_idx").on(t.createdAt)]);

/** Visitor statistics: a counter per day, page and language. No cookies, IP addresses or visitor ids. */
export const pageViews = pgTable("page_views", {
  day: date("day").notNull(),
  path: varchar("path", { length: 200 }).notNull(),
  locale: varchar("locale", { length: 10 }).notNull(),
  views: integer("views").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.day, t.path, t.locale] })]);
