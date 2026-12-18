import { date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { id, timestamps } from "./_common";
import { orgMemberRole } from "./enums";
import { organisationMembers, organisations, users } from "./identity";

/** An invitation for a person (by email) to join an organisation as HR staff or as an employee. */
export const orgInvitations = pgTable(
  "org_invitations",
  {
    id: id(),
    organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 320 }).notNull(),
    memberRole: orgMemberRole("member_role").notNull(),
    invitedBy: uuid("invited_by").notNull().references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("org_invitations_org_idx").on(t.organisationId), index("org_invitations_email_idx").on(t.email)],
);

/**
 * Right-to-work dates an employer tracks for an employee (visa, work or residence permit, passport). Only the
 * type, country and expiry are kept: no document numbers or scans, which belong in the employee's own case.
 */
export const employeePermits = pgTable(
  "employee_permits",
  {
    id: id(),
    organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
    memberId: uuid("member_id").notNull().references(() => organisationMembers.id, { onDelete: "cascade" }),
    permitType: varchar("permit_type", { length: 40 }).notNull(),
    countryCode: varchar("country_code", { length: 2 }).notNull(),
    expiresOn: date("expires_on").notNull(),
    note: text("note"),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    ...timestamps,
  },
  (t) => [index("employee_permits_org_expiry_idx").on(t.organisationId, t.expiresOn), index("employee_permits_member_idx").on(t.memberId)],
);

/** One row per reminder sent, so a scheduled job run twice never sends the same reminder twice. */
export const expiryReminders = pgTable(
  "expiry_reminders",
  {
    id: id(),
    permitId: uuid("permit_id").notNull().references(() => employeePermits.id, { onDelete: "cascade" }),
    daysBefore: integer("days_before").notNull(),
    expiresOn: date("expires_on").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("expiry_reminders_uq").on(t.permitId, t.daysBefore, t.expiresOn)],
);
