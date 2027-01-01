import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { id, timestamps } from "./_common";
import { aiAssistant, aiMessageRole, aiReviewStatus, articleType, contentStatus, verificationStatus } from "./enums";
import { organisations, users } from "./identity";
import { cases } from "./clients";
import { routeSources } from "./immigration";

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: id(),
    assistant: aiAssistant("assistant").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    /** Tenant scope. Retrieval is filtered by this; the model never sees documents outside it. */
    organisationId: uuid("organisation_id").references(() => organisations.id),
    caseId: uuid("case_id").references(() => cases.id),
    locale: varchar("locale", { length: 10 }).notNull(),
    modelProvider: varchar("model_provider", { length: 40 }).notNull(),
    modelName: varchar("model_name", { length: 80 }).notNull(),
    /** User opted out of transcript retention: messages are redacted after the response is delivered. */
    retainTranscript: boolean("retain_transcript").notNull().default(true),
    anonymousTokenHash: varchar("anonymous_token_hash", { length: 64 }),
    ...timestamps,
  },
  (t) => [index("ai_conversations_user_idx").on(t.userId)],
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: id(),
    conversationId: uuid("conversation_id").notNull().references(() => aiConversations.id, { onDelete: "cascade" }),
    role: aiMessageRole("role").notNull(),
    content: text("content").notNull(),
    promptInjectionScore: integer("prompt_injection_score"),
    flagged: boolean("flagged").notNull().default(false),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/** Citations attached to an assistant message. Only verified sources may be cited. */
export const aiSources = pgTable("ai_sources", {
  id: id(),
  aiMessageId: uuid("ai_message_id").notNull().references(() => aiMessages.id, { onDelete: "cascade" }),
  routeSourceId: uuid("route_source_id").references(() => routeSources.id),
  contentSourceId: uuid("content_source_id"),
  chunkId: varchar("chunk_id", { length: 120 }),
  sourceVerifiedAt: timestamp("source_verified_at", { withTimezone: true }).notNull(),
  relevanceScore: integer("relevance_score"),
});

export const aiFeedback = pgTable("ai_feedback", {
  id: id(),
  aiMessageId: uuid("ai_message_id").notNull().references(() => aiMessages.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiReviewQueue = pgTable(
  "ai_review_queue",
  {
    id: id(),
    aiMessageId: uuid("ai_message_id").notNull().references(() => aiMessages.id, { onDelete: "cascade" }),
    reason: varchar("reason", { length: 60 }).notNull(),
    status: aiReviewStatus("status").notNull().default("pending"),
    reviewerId: uuid("reviewer_id").references(() => users.id),
    correctedContent: text("corrected_content"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("ai_review_queue_status_idx").on(t.status)],
);

export const articles = pgTable(
  "articles",
  {
    id: id(),
    type: articleType("type").notNull(),
    slug: varchar("slug", { length: 200 }).notNull(),
    countryId: uuid("country_id"),
    currentVersionId: uuid("current_version_id"),
    authorId: uuid("author_id").notNull().references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex("articles_type_slug_uq").on(t.type, t.slug)],
);

/** One row per (article, locale, version). Published legal policies are immutable. */
export const articleVersions = pgTable(
  "article_versions",
  {
    id: id(),
    articleId: uuid("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 10 }).notNull(),
    versionNumber: integer("version_number").notNull(),
    status: contentStatus("status").notNull().default("draft"),
    title: text("title").notNull(),
    summary: text("summary"),
    body: jsonb("body").notNull(),
    seo: jsonb("seo").notNull().default({}),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("article_versions_uq").on(t.articleId, t.locale, t.versionNumber),
    index("article_versions_published_idx").on(t.articleId, t.locale, t.status),
  ],
);

export const contentSources = pgTable("content_sources", {
  id: id(),
  articleVersionId: uuid("article_version_id").references(() => articleVersions.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  verificationStatus: verificationStatus("verification_status").notNull().default("unverified"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  ...timestamps,
});

export const translationRecords = pgTable(
  "translation_records",
  {
    id: id(),
    namespace: varchar("namespace", { length: 80 }).notNull(),
    key: varchar("key", { length: 200 }).notNull(),
    locale: varchar("locale", { length: 10 }).notNull(),
    value: text("value").notNull(),
    isMachineTranslated: boolean("is_machine_translated").notNull().default(false),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("translation_records_uq").on(t.namespace, t.key, t.locale)],
);
