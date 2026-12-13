import { sql } from "drizzle-orm";
import { boolean, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { id, softDelete, timestamps } from "./_common";
import { authTokenPurpose, orgMemberRole, orgStatus, orgType, roleKey, userStatus } from "./enums";

export const users = pgTable(
  "users",
  {
    id: id(),
    email: varchar("email", { length: 320 }).notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    phone: varchar("phone", { length: 32 }),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    /** Argon2id hash. Never a reversible value. */
    passwordHash: text("password_hash"),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    /** TOTP secret, encrypted at application level (AES-256-GCM, key from secret manager). */
    mfaSecretEncrypted: text("mfa_secret_encrypted"),
    /** Last accepted TOTP time step; a code can never be used twice. */
    mfaLastStep: integer("mfa_last_step"),
    status: userStatus("status").notNull().default("pending_verification"),
    preferredLocale: varchar("preferred_locale", { length: 10 }).notNull().default("fa"),
    preferredCurrency: varchar("preferred_currency", { length: 3 }).notNull().default("IRR"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    ...timestamps,
    ...softDelete,
  },
  (t) => [uniqueIndex("users_email_lower_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** SHA-256 of the opaque session token; raw token only lives in an HttpOnly cookie. */
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    mfaPassed: boolean("mfa_passed").notNull().default(false),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sessions_token_hash_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

export const profiles = pgTable("profiles", {
  id: id(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  givenName: varchar("given_name", { length: 120 }),
  familyName: varchar("family_name", { length: 120 }),
  displayName: varchar("display_name", { length: 200 }),
  dateOfBirth: date("date_of_birth"),
  avatarObjectKey: text("avatar_object_key"),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Tehran"),
  ...timestamps,
});

export const organisations = pgTable(
  "organisations",
  {
    id: id(),
    type: orgType("type").notNull(),
    legalName: varchar("legal_name", { length: 300 }).notNull(),
    tradingName: varchar("trading_name", { length: 300 }),
    registrationNumber: varchar("registration_number", { length: 100 }),
    countryCode: varchar("country_code", { length: 2 }).notNull(),
    status: orgStatus("status").notNull().default("pending_verification"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => users.id),
    settings: jsonb("settings").notNull().default({}),
    ...timestamps,
    ...softDelete,
  },
  (t) => [index("organisations_status_idx").on(t.status)],
);

export const organisationMembers = pgTable(
  "organisation_members",
  {
    id: id(),
    organisationId: uuid("organisation_id").notNull().references(() => organisations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    memberRole: orgMemberRole("member_role").notNull(),
    /**
     * Employees must explicitly consent before an employer can see their case details.
     * Without consent, employer admins only see high-level status + expiry dates required for compliance.
     */
    employeeSharingConsentAt: timestamp("employee_sharing_consent_at", { withTimezone: true }),
    invitedBy: uuid("invited_by").references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex("org_members_org_user_uq").on(t.organisationId, t.userId), index("org_members_user_idx").on(t.userId)],
);

export const roles = pgTable("roles", {
  id: id(),
  key: roleKey("key").notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  isStaff: boolean("is_staff").notNull().default(false),
  ...timestamps,
});

export const permissions = pgTable("permissions", {
  id: id(),
  /** e.g. `case:read:assigned`, `route:publish`. See src/lib/rbac/permissions.ts for the canonical list. */
  key: varchar("key", { length: 100 }).notNull().unique(),
  description: text("description"),
  ...timestamps,
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    /** Optional scope: a role held within one organisation only (e.g. employer_admin). */
    organisationId: uuid("organisation_id").references(() => organisations.id, { onDelete: "cascade" }),
    grantedBy: uuid("granted_by").references(() => users.id),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_roles_uq").on(t.userId, t.roleId, t.organisationId), index("user_roles_user_idx").on(t.userId)],
);

export const userConsents = pgTable(
  "user_consents",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** e.g. terms, privacy, marketing, ai_processing, employer_sharing, cross_border_transfer */
    consentType: varchar("consent_type", { length: 64 }).notNull(),
    documentVersion: varchar("document_version", { length: 32 }).notNull(),
    locale: varchar("locale", { length: 10 }).notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    ipAddress: varchar("ip_address", { length: 45 }),
  },
  (t) => [index("user_consents_user_type_idx").on(t.userId, t.consentType)],
);

/** Single-use tokens sent by email. Only the SHA-256 hash is stored. */
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    purpose: authTokenPurpose("purpose").notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auth_tokens_hash_uq").on(t.tokenHash), index("auth_tokens_user_purpose_idx").on(t.userId, t.purpose)],
);

/** One-time MFA recovery codes (hashed). */
export const mfaRecoveryCodes = pgTable(
  "mfa_recovery_codes",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mfa_recovery_user_idx").on(t.userId)],
);
