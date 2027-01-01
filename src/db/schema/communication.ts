import { boolean, index, jsonb, pgTable, primaryKey, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { id, softDelete, timestamps } from "./_common";
import { deliveryStatus, notificationChannel } from "./enums";
import { organisations, users } from "./identity";
import { cases } from "./clients";
import { professionals } from "./professionals";

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    /** case: client and the assigned team; support: a user and our staff; enquiry: a user and a professional; employer: HR and our staff. */
    kind: varchar("kind", { length: 20 }).notNull().default("case"),
    caseId: uuid("case_id").references(() => cases.id, { onDelete: "cascade" }),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    professionalId: uuid("professional_id").references(() => professionals.id),
    subject: text("subject"),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("conversations_case_idx").on(t.caseId)],
);

/** Read markers only. Who may read a conversation is decided by its kind (see drizzle/0015), never by this table. */
export const conversationParticipants = pgTable(
  "conversation_participants",
  {
    conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.conversationId, t.userId] })],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id").notNull().references(() => users.id),
    body: text("body").notNull(),
    ...timestamps,
    ...softDelete,
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const attachments = pgTable("attachments", {
  id: id(),
  messageId: uuid("message_id").notNull().references(() => messages.id, { onDelete: "cascade" }),
  documentVersionId: uuid("document_version_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    channel: notificationChannel("channel").notNull(),
    templateKey: varchar("template_key", { length: 80 }).notNull(),
    payload: jsonb("payload").notNull().default({}),
    linkPath: text("link_path"),
    status: deliveryStatus("status").notNull().default("queued"),
    readAt: timestamp("read_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("notifications_user_unread_idx").on(t.userId, t.readAt)],
);

export const emailLogs = pgTable("email_logs", {
  id: id(),
  notificationId: uuid("notification_id").references(() => notifications.id, { onDelete: "set null" }),
  toAddress: varchar("to_address", { length: 320 }).notNull(),
  templateKey: varchar("template_key", { length: 80 }).notNull(),
  providerMessageId: text("provider_message_id"),
  status: deliveryStatus("status").notNull().default("queued"),
  error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** User-facing activity feed (what happened on my case). Distinct from security audit_logs. */
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id),
    caseId: uuid("case_id").references(() => cases.id, { onDelete: "cascade" }),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    verb: varchar("verb", { length: 80 }).notNull(),
    objectType: varchar("object_type", { length: 60 }).notNull(),
    objectId: uuid("object_id"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_logs_case_idx").on(t.caseId, t.createdAt)],
);

/** Public contact form submissions. Anyone may insert; only staff may read (RLS). */
export const contactEnquiries = pgTable(
  "contact_enquiries",
  {
    id: id(),
    name: varchar("name", { length: 200 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    topic: varchar("topic", { length: 40 }).notNull(),
    destinationCountry: varchar("destination_country", { length: 2 }),
    message: text("message").notNull(),
    locale: varchar("locale", { length: 10 }).notNull(),
    consentPrivacy: boolean("consent_privacy").notNull(),
    privacyPolicyVersion: varchar("privacy_policy_version", { length: 32 }),
    status: varchar("status", { length: 20 }).notNull().default("new"),
    handledBy: uuid("handled_by").references(() => users.id),
    ipHash: varchar("ip_hash", { length: 64 }),
    ...timestamps,
  },
  (t) => [index("contact_enquiries_status_idx").on(t.status, t.createdAt)],
);
