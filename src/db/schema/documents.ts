import { bigint, index, integer, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { id, softDelete, timestamps } from "./_common";
import { documentRequestStatus, documentStatus, scanStatus } from "./enums";
import { organisations, users } from "./identity";
import { cases, clients } from "./clients";
import { professionals } from "./professionals";

export const documents = pgTable(
  "documents",
  {
    id: id(),
    ownerClientId: uuid("owner_client_id").references(() => clients.id, { onDelete: "restrict" }),
    caseId: uuid("case_id").references(() => cases.id, { onDelete: "set null" }),
    /** Evidence a professional provides for verification (licence, ID, qualifications). Never on a case. */
    ownerProfessionalId: uuid("owner_professional_id").references(() => professionals.id, { onDelete: "restrict" }),
    organisationId: uuid("organisation_id").references(() => organisations.id),
    documentType: varchar("document_type", { length: 80 }).notNull(),
    title: text("title").notNull(),
    status: documentStatus("status").notNull().default("uploaded"),
    currentVersionId: uuid("current_version_id"),
    expiresOn: timestamp("expires_on", { withTimezone: true }),
    uploadedBy: uuid("uploaded_by").notNull().references(() => users.id),
    ...timestamps,
    ...softDelete,
  },
  (t) => [index("documents_owner_idx").on(t.ownerClientId), index("documents_case_idx").on(t.caseId), index("documents_professional_idx").on(t.ownerProfessionalId)],
);

/** Files live in private, server-side-encrypted object storage. Only the object key is stored; downloads use short-lived signed URLs. */
export const documentVersions = pgTable(
  "document_versions",
  {
    id: id(),
    documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    objectKey: text("object_key").notNull(),
    originalFilename: text("original_filename").notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    scanStatus: scanStatus("scan_status").notNull().default("pending"),
    scannedAt: timestamp("scanned_at", { withTimezone: true }),
    encryptionKeyId: varchar("encryption_key_id", { length: 120 }),
    uploadedBy: uuid("uploaded_by").notNull().references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("document_versions_doc_num_uq").on(t.documentId, t.versionNumber)],
);

export const documentRequests = pgTable(
  "document_requests",
  {
    id: id(),
    caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    requestedFromClientId: uuid("requested_from_client_id").notNull().references(() => clients.id),
    documentType: varchar("document_type", { length: 80 }).notNull(),
    instructions: text("instructions"),
    status: documentRequestStatus("status").notNull().default("requested"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    fulfilledByDocumentId: uuid("fulfilled_by_document_id").references(() => documents.id),
    requestedBy: uuid("requested_by").notNull().references(() => users.id),
    ...timestamps,
  },
  (t) => [index("document_requests_case_idx").on(t.caseId)],
);

export const documentReviews = pgTable("document_reviews", {
  id: id(),
  documentVersionId: uuid("document_version_id").notNull().references(() => documentVersions.id, { onDelete: "cascade" }),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id),
  decision: documentStatus("decision").notNull(),
  comments: text("comments"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
});
