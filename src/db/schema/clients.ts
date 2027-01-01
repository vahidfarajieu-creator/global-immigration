import { boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { id, softDelete, timestamps } from "./_common";
import {
  assessmentOutcome,
  assessmentStatus,
  caseParticipantRole,
  caseStatus,
  priority,
  taskStatus,
} from "./enums";
import { organisations, users } from "./identity";
import { countries, immigrationRoutes, routeVersions } from "./immigration";

export const clients = pgTable(
  "clients",
  {
    id: id(),
    /** The owning user account. RLS: a client user sees only rows where user_id = current user. */
    userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "restrict" }),
    /** Set when the client is an employee sponsored through an employer. */
    sponsoringOrganisationId: uuid("sponsoring_organisation_id").references(() => organisations.id),
    countryOfResidence: varchar("country_of_residence", { length: 2 }),
    maritalStatus: varchar("marital_status", { length: 32 }),
    occupation: text("occupation"),
    notes: text("notes"),
    ...timestamps,
    ...softDelete,
  },
  (t) => [index("clients_org_idx").on(t.sponsoringOrganisationId)],
);

export const clientAddresses = pgTable("client_addresses", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 32 }).notNull().default("residential"),
  line1: text("line1").notNull(),
  line2: text("line2"),
  city: text("city").notNull(),
  region: text("region"),
  postalCode: varchar("postal_code", { length: 32 }),
  countryCode: varchar("country_code", { length: 2 }).notNull(),
  validFrom: date("valid_from"),
  validTo: date("valid_to"),
  ...timestamps,
});

export const clientNationalities = pgTable(
  "client_nationalities",
  {
    id: id(),
    clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
    countryCode: varchar("country_code", { length: 2 }).notNull(),
    acquiredBy: varchar("acquired_by", { length: 32 }),
    /** Passport number is encrypted at application level. */
    passportNumberEncrypted: text("passport_number_encrypted"),
    passportExpiry: date("passport_expiry"),
    isPrimary: boolean("is_primary").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("client_nationalities_uq").on(t.clientId, t.countryCode)],
);

export const dependants = pgTable("dependants", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  relationship: varchar("relationship", { length: 32 }).notNull(),
  givenName: varchar("given_name", { length: 120 }).notNull(),
  familyName: varchar("family_name", { length: 120 }).notNull(),
  dateOfBirth: date("date_of_birth"),
  nationalityCode: varchar("nationality_code", { length: 2 }),
  ...timestamps,
  ...softDelete,
});

export const assessments = pgTable(
  "assessments",
  {
    id: id(),
    /** Null for anonymous public assessments (stored with a session-bound anonymous token). */
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }),
    anonymousTokenHash: varchar("anonymous_token_hash", { length: 64 }),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    destinationCountryId: uuid("destination_country_id").references(() => countries.id),
    status: assessmentStatus("status").notNull().default("in_progress"),
    locale: varchar("locale", { length: 10 }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    engineVersion: varchar("engine_version", { length: 32 }).notNull(),
    /** Employer checks: a job title or reference the HR team recognises (never a passport number). */
    subjectLabel: varchar("subject_label", { length: 120 }),
    ...timestamps,
  },
  (t) => [index("assessments_client_idx").on(t.clientId)],
);

export const assessmentAnswers = pgTable(
  "assessment_answers",
  {
    id: id(),
    assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
    answerKey: varchar("answer_key", { length: 120 }).notNull(),
    value: jsonb("value"),
    ...timestamps,
  },
  (t) => [uniqueIndex("assessment_answers_uq").on(t.assessmentId, t.answerKey)],
);

/** One row per route evaluated. Pins the exact route_version used so results are reproducible. */
export const assessmentResults = pgTable(
  "assessment_results",
  {
    id: id(),
    assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
    routeId: uuid("route_id").notNull().references(() => immigrationRoutes.id),
    routeVersionId: uuid("route_version_id").notNull().references(() => routeVersions.id, { onDelete: "restrict" }),
    outcome: assessmentOutcome("outcome").notNull(),
    /** Per-rule trace: [{ruleId, answerKey, operator, expected, actual, passed|missing}] */
    trace: jsonb("trace").notNull(),
    missingAnswerKeys: jsonb("missing_answer_keys").notNull().default([]),
    routeVerifiedAt: timestamp("route_verified_at", { withTimezone: true }),
    disclaimerVersion: varchar("disclaimer_version", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assessment_results_assessment_idx").on(t.assessmentId)],
);

export const cases = pgTable(
  "cases",
  {
    id: id(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "restrict" }),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    routeId: uuid("route_id").references(() => immigrationRoutes.id),
    routeVersionId: uuid("route_version_id").references(() => routeVersions.id),
    destinationCountryId: uuid("destination_country_id").notNull().references(() => countries.id),
    status: caseStatus("status").notNull().default("enquiry"),
    priority: priority("priority").notNull().default("normal"),
    /** For employer expiry monitoring: the permission end date once granted. */
    permissionExpiresOn: date("permission_expires_on"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
    ...softDelete,
  },
  (t) => [
    index("cases_client_idx").on(t.clientId),
    index("cases_org_idx").on(t.organisationId),
    index("cases_status_idx").on(t.status),
    index("cases_expiry_idx").on(t.permissionExpiresOn),
  ],
);

export const caseParticipants = pgTable(
  "case_participants",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id),
    dependantId: uuid("dependant_id").references(() => dependants.id),
    role: caseParticipantRole("role").notNull(),
    ...timestamps,
  },
  (t) => [index("case_participants_case_idx").on(t.caseId)],
);

/** Staff/professional assignments. RLS: professionals & caseworkers see only cases they are actively assigned to. */
export const caseAssignments = pgTable(
  "case_assignments",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id),
    professionalId: uuid("professional_id"),
    assignmentRole: varchar("assignment_role", { length: 32 }).notNull(),
    assignedBy: uuid("assigned_by").references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [index("case_assignments_user_active_idx").on(t.userId, t.endedAt), index("case_assignments_case_idx").on(t.caseId)],
);

export const caseStatusHistory = pgTable(
  "case_status_history",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    fromStatus: caseStatus("from_status"),
    toStatus: caseStatus("to_status").notNull(),
    changedBy: uuid("changed_by").references(() => users.id),
    reason: text("reason"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("case_status_history_case_idx").on(t.caseId)],
);

export const caseNotes = pgTable("case_notes", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  /** Internal notes are never visible to the client or employer. */
  isInternal: boolean("is_internal").notNull().default(true),
  ...timestamps,
});

export const caseTasks = pgTable(
  "case_tasks",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatus("status").notNull().default("open"),
    priority: priority("priority").notNull().default("normal"),
    assigneeId: uuid("assignee_id").references(() => users.id),
    visibleToClient: boolean("visible_to_client").notNull().default(false),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("case_tasks_case_idx").on(t.caseId), index("case_tasks_assignee_idx").on(t.assigneeId, t.status)],
);

export const caseDeadlines = pgTable(
  "case_deadlines",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    isStatutory: boolean("is_statutory").notNull().default(false),
    reminderOffsetsDays: jsonb("reminder_offsets_days").notNull().default([30, 14, 7, 1]),
    metAt: timestamp("met_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("case_deadlines_due_idx").on(t.dueAt)],
);
