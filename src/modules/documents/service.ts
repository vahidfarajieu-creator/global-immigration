import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { accessLogs, cases, clients, documentRequests, documentReviews, documents, documentVersions } from "@/db/schema";
import { can, ForbiddenError } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import type { ScanResult } from "@/lib/server/files/clamav";
import { decryptFile, encryptFile, FILE_KEY_ID, MAX_UPLOAD_BYTES, safeFilename, sniffType } from "@/lib/server/files/file-crypto";
import type { ObjectStore } from "@/lib/server/files/storage";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

export class DocumentError extends Error {
  constructor(public code: "not_found" | "empty" | "too_large" | "unsupported_type" | "infected" | "scan_unavailable" | "storage_unavailable" | "not_available" | "locked" | "request_closed" | "reason_required") {
    super(code);
  }
}

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

/**
 * What uploads need from the outside world. `scan` is null when no virus scanner is configured: then uploads are
 * refused unless `allowUnscanned` is true (development only), and such files are marked "skipped", never "clean".
 */
export interface FileDeps {
  store: ObjectStore | null;
  scan: ((data: Buffer) => Promise<ScanResult>) | null;
  allowUnscanned: boolean;
}

export const DOCUMENT_TYPES = [
  "passport", "national_id", "birth_certificate", "marriage_certificate", "photo", "bank_statement", "employment_letter",
  "education_certificate", "language_test", "police_certificate", "medical_report", "sponsorship_letter", "other",
] as const;

export const uploadInput = z.object({
  title: z.string().trim().min(2).max(200),
  documentType: z.enum(DOCUMENT_TYPES),
  caseId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
  requestId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
  /** Replace the file of an existing document (for example after it was rejected). */
  documentId: z.uuid().optional().or(z.literal("")).transform((v) => v || null),
});

async function myClientId(db: DbLike, userId: string) {
  const [c] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.userId, userId), isNull(clients.deletedAt)));
  if (!c) throw new DocumentError("not_found");
  return c.id;
}

/** Checks the file, scans it, encrypts it, stores it, then records it. Returns the document id. */
type FileIn = { name: string; data: Buffer };

/** Size and real-type checks. The browser's claimed type and file name are never trusted. */
export function checkFile(deps: FileDeps, file: FileIn) {
  if (file.data.length === 0) throw new DocumentError("empty");
  if (file.data.length > MAX_UPLOAD_BYTES) throw new DocumentError("too_large");
  const type = sniffType(file.data);
  if (!type) throw new DocumentError("unsupported_type");
  if (!deps.store) throw new DocumentError("storage_unavailable");
  return type;
}

/** Virus scan before anything is stored. A scanner problem never counts as clean. */
export async function scanFile(db: DbLike, deps: FileDeps, actorId: string, data: Buffer, subject: { type: string; id: string }): Promise<"clean" | "skipped"> {
  if (deps.scan) {
    const r = await deps.scan(data);
    if (r.status === "infected") {
      await writeAudit(db, { actorId, action: "document.upload.infected", entityType: subject.type, entityId: subject.id, after: { signature: r.signature } });
      throw new DocumentError("infected");
    }
    if (r.status !== "clean") throw new DocumentError("scan_unavailable");
    return "clean";
  }
  if (deps.allowUnscanned) return "skipped";
  throw new DocumentError("scan_unavailable");
}

/**
 * Encrypts and stores the file, then records the document (when `createDocument` is given) and its new version.
 * If recording fails, the stored object is removed again.
 */
async function storeAndRecord(
  db: DbLike, deps: FileDeps, actorId: string, file: FileIn, type: { mime: string; ext: string }, scanStatus: "clean" | "skipped",
  folder: string, docId: string, createDocument: (() => Promise<unknown>) | null, after: () => Promise<unknown>,
) {
  const versionNumber = createDocument ? 1 : ((await db.select({ n: max(documentVersions.versionNumber) }).from(documentVersions).where(eq(documentVersions.documentId, docId)))[0]?.n ?? 0) + 1;
  const key = `docs/${folder}/${docId}/${versionNumber}-${randomBytes(8).toString("hex")}`;
  await deps.store!.put(key, encryptFile(file.data, key));
  try {
    if (createDocument) await createDocument();
    const [v] = await db
      .insert(documentVersions)
      .values({
        documentId: docId, versionNumber, objectKey: key, originalFilename: safeFilename(file.name, type.ext), mimeType: type.mime,
        sizeBytes: file.data.length, sha256: createHash("sha256").update(file.data).digest("hex"), scanStatus, scannedAt: scanStatus === "clean" ? new Date() : null,
        encryptionKeyId: FILE_KEY_ID, uploadedBy: actorId,
      })
      .returning({ id: documentVersions.id });
    await db.update(documents).set({ currentVersionId: v!.id, status: "available" }).where(eq(documents.id, docId));
    await after();
  } catch (e) {
    // The record could not be written: do not leave an orphaned file behind.
    await deps.store!.remove(key).catch(() => {});
    throw e;
  }
  return versionNumber;
}

/** Checks the file, scans it, encrypts it, stores it, then records it. Returns the document id. */
export async function uploadMyDocument(db: DbLike, actor: Actor, deps: FileDeps, input: z.input<typeof uploadInput>, file: FileIn) {
  if (!can(actor.roles, "document:upload:own")) throw new ForbiddenError("document:upload:own");
  const d = uploadInput.parse(input);
  const type = checkFile(deps, file);

  const clientId = await myClientId(db, actor.userId);
  let caseId = d.caseId;
  let documentType: string = d.documentType;
  let request: typeof documentRequests.$inferSelect | null = null;
  if (d.requestId) {
    request = (await db.select().from(documentRequests).where(and(eq(documentRequests.id, d.requestId), eq(documentRequests.requestedFromClientId, clientId))))[0] ?? null;
    if (!request) throw new DocumentError("not_found");
    if (!["requested", "overdue"].includes(request.status)) throw new DocumentError("request_closed");
    caseId = request.caseId;
    documentType = request.documentType;
  }
  if (caseId) {
    const [c] = await db.select({ id: cases.id }).from(cases).where(and(eq(cases.id, caseId), eq(cases.clientId, clientId), isNull(cases.deletedAt)));
    if (!c) throw new DocumentError("not_found");
  }
  let existing: typeof documents.$inferSelect | null = null;
  if (d.documentId) {
    existing = (await db.select().from(documents).where(and(eq(documents.id, d.documentId), eq(documents.ownerClientId, clientId), isNull(documents.deletedAt))))[0] ?? null;
    if (!existing) throw new DocumentError("not_found");
    if (existing.status === "under_review" || existing.status === "accepted") throw new DocumentError("locked");
  }
  const scanStatus = await scanFile(db, deps, actor.userId, file.data, { type: "client", id: clientId });
  const docId = existing?.id ?? randomUUID();
  await storeAndRecord(
    db, deps, actor.userId, file, type, scanStatus, clientId, docId,
    existing ? null : () => db.insert(documents).values({ id: docId, ownerClientId: clientId, caseId, documentType, title: d.title, status: "uploaded", uploadedBy: actor.userId }),
    async () => {
      if (request) await db.update(documentRequests).set({ status: "fulfilled", fulfilledByDocumentId: docId }).where(eq(documentRequests.id, request.id));
      await writeAudit(db, { actorId: actor.userId, action: existing ? "document.new_version" : "document.upload", entityType: "document", entityId: docId, after: { caseId, scan: scanStatus, requestId: request?.id ?? null } });
    },
  );
  return docId;
}

/**
 * Evidence for professional verification (licence, ID, qualification). Stored like client documents, owned by the
 * professional, never on a case. Replacing evidence adds a new version.
 */
export async function uploadProfessionalEvidence(
  db: DbLike, actor: Actor, deps: FileDeps, professionalId: string, input: { title: string; documentType: string; documentId?: string | null }, file: FileIn,
) {
  const type = checkFile(deps, file);
  let existingId: string | null = null;
  if (input.documentId) {
    const [e] = await db.select({ id: documents.id, status: documents.status }).from(documents).where(and(eq(documents.id, input.documentId), eq(documents.ownerProfessionalId, professionalId), isNull(documents.deletedAt)));
    if (!e) throw new DocumentError("not_found");
    if (e.status === "under_review" || e.status === "accepted") throw new DocumentError("locked");
    existingId = e.id;
  }
  const scanStatus = await scanFile(db, deps, actor.userId, file.data, { type: "professional", id: professionalId });
  const docId = existingId ?? randomUUID();
  await storeAndRecord(
    db, deps, actor.userId, file, type, scanStatus, `pro-${professionalId}`, docId,
    existingId ? null : () => db.insert(documents).values({ id: docId, ownerProfessionalId: professionalId, documentType: input.documentType, title: input.title, status: "uploaded", uploadedBy: actor.userId }),
    () => writeAudit(db, { actorId: actor.userId, action: "professional.evidence.upload", entityType: "professional", entityId: professionalId, after: { documentId: docId, scan: scanStatus } }),
  );
  return docId;
}

/** The client's own documents. */
export async function listMyDocuments(db: DbLike, userId: string) {
  return db
    .select({
      id: documents.id, title: documents.title, documentType: documents.documentType, status: documents.status, createdAt: documents.createdAt,
      caseReference: cases.reference, filename: documentVersions.originalFilename, sizeBytes: documentVersions.sizeBytes,
      versionNumber: documentVersions.versionNumber, scanStatus: documentVersions.scanStatus,
    })
    .from(documents)
    .innerJoin(clients, eq(clients.id, documents.ownerClientId))
    .leftJoin(cases, eq(cases.id, documents.caseId))
    .leftJoin(documentVersions, eq(documentVersions.id, documents.currentVersionId))
    .where(and(eq(clients.userId, userId), isNull(documents.deletedAt)))
    .orderBy(desc(documents.createdAt));
}

/** Latest review comment per document, for showing why a document was rejected. */
export async function latestReviews(db: DbLike, documentIds: string[]) {
  if (!documentIds.length) return new Map<string, { decision: string; comments: string | null }>();
  const rows = await db
    .select({ documentId: documentVersions.documentId, decision: documentReviews.decision, comments: documentReviews.comments, at: documentReviews.reviewedAt })
    .from(documentReviews)
    .innerJoin(documentVersions, eq(documentVersions.id, documentReviews.documentVersionId))
    .where(inArray(documentVersions.documentId, documentIds))
    .orderBy(desc(documentReviews.reviewedAt));
  const out = new Map<string, { decision: string; comments: string | null }>();
  for (const r of rows) if (!out.has(r.documentId)) out.set(r.documentId, { decision: r.decision, comments: r.comments });
  return out;
}

/** The client removes one of their own documents (soft delete). Documents under review or accepted stay. */
export async function deleteMyDocument(db: DbLike, actor: Actor, documentId: string) {
  const clientId = await myClientId(db, actor.userId);
  const [doc] = await db.select({ status: documents.status }).from(documents).where(and(eq(documents.id, documentId), eq(documents.ownerClientId, clientId), isNull(documents.deletedAt)));
  if (!doc) throw new DocumentError("not_found");
  if (doc.status === "under_review" || doc.status === "accepted") throw new DocumentError("locked");
  const r = await db.execute(sql`select app_soft_delete_document(${documentId}) as ok`);
  if (!(r as unknown as { ok: boolean }[])[0]?.ok) throw new DocumentError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: "document.delete", entityType: "document", entityId: documentId });
}

export type ReadResult = { ok: true; data: Buffer; filename: string; mime: string } | { ok: false; code: "not_found" | "not_available" | "storage_unavailable" };

/**
 * Returns the decrypted file for download. Row-level security decides whether the caller can see the document at all.
 * Every attempt, granted or not, goes into the access log; refusals are returned, not thrown, so the log entry is kept.
 */
export async function readDocument(db: DbLike, actor: Actor, store: ObjectStore | null, documentId: string, ip: string | null = null): Promise<ReadResult> {
  const log = (granted: boolean, reason: string | null) =>
    db.insert(accessLogs).values({ userId: actor.userId, resourceType: "document", resourceId: documentId, action: "download", granted, reason, ipAddress: ip });
  const [row] = await db
    .select({ key: documentVersions.objectKey, filename: documentVersions.originalFilename, mime: documentVersions.mimeType, scan: documentVersions.scanStatus })
    .from(documents)
    .innerJoin(documentVersions, eq(documentVersions.id, documents.currentVersionId))
    .where(and(eq(documents.id, documentId), isNull(documents.deletedAt)));
  if (!row) {
    await log(false, "not_visible");
    return { ok: false, code: "not_found" };
  }
  if (row.scan !== "clean" && row.scan !== "skipped") {
    await log(false, `scan_${row.scan}`);
    return { ok: false, code: "not_available" };
  }
  if (!store) return { ok: false, code: "storage_unavailable" };
  const data = decryptFile(await store.get(row.key), row.key);
  await log(true, null);
  return { ok: true, data, filename: row.filename, mime: row.mime };
}

// ---------- Staff side ----------

const canReview = (a: Actor) => can(a.roles, "document:review:assigned") || can(a.roles, "case:assign");

export const requestInput = z.object({
  documentType: z.enum(DOCUMENT_TYPES),
  instructions: z.string().trim().max(2000).optional().transform((v) => v || null),
  dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).transform((v) => (v ? new Date(`${v}T23:59:59Z`) : null)),
});
export async function requestDocument(db: DbLike, actor: Actor, caseId: string, input: z.input<typeof requestInput>) {
  if (!canReview(actor)) throw new ForbiddenError("document:review:assigned");
  const d = requestInput.parse(input);
  const [c] = await db.select({ clientId: cases.clientId }).from(cases).where(and(eq(cases.id, caseId), isNull(cases.deletedAt)));
  if (!c) throw new DocumentError("not_found");
  const [r] = await db.insert(documentRequests).values({ caseId, requestedFromClientId: c.clientId, documentType: d.documentType, instructions: d.instructions, dueAt: d.dueAt, requestedBy: actor.userId }).returning({ id: documentRequests.id });
  await writeAudit(db, { actorId: actor.userId, action: "document.request", entityType: "case", entityId: caseId, after: { requestId: r!.id, type: d.documentType } });
  return r!.id;
}

export async function cancelRequest(db: DbLike, actor: Actor, requestId: string) {
  if (!canReview(actor)) throw new ForbiddenError("document:review:assigned");
  const [r] = await db.update(documentRequests).set({ status: "cancelled" }).where(and(eq(documentRequests.id, requestId), inArray(documentRequests.status, ["requested", "overdue"]))).returning({ caseId: documentRequests.caseId });
  if (!r) throw new DocumentError("request_closed");
  await writeAudit(db, { actorId: actor.userId, action: "document.request.cancel", entityType: "case", entityId: r.caseId, after: { requestId } });
}

/** Records a review decision on the current file. A rejection reopens the request it fulfilled, with the reason. */
export async function reviewDocument(db: DbLike, actor: Actor, documentId: string, decision: "under_review" | "accepted" | "rejected", comments?: string) {
  if (!canReview(actor)) throw new ForbiddenError("document:review:assigned");
  const note = comments?.trim().slice(0, 2000) || null;
  if (decision === "rejected" && !note) throw new DocumentError("reason_required");
  const [doc] = await db.select({ versionId: documents.currentVersionId, caseId: documents.caseId, status: documents.status }).from(documents).where(and(eq(documents.id, documentId), isNull(documents.deletedAt)));
  if (!doc?.versionId || !doc.caseId) throw new DocumentError("not_found");
  await db.update(documents).set({ status: decision }).where(eq(documents.id, documentId));
  await db.insert(documentReviews).values({ documentVersionId: doc.versionId, reviewerId: actor.userId, decision, comments: note });
  if (decision === "rejected") {
    await db.update(documentRequests).set({ status: "requested", fulfilledByDocumentId: null }).where(eq(documentRequests.fulfilledByDocumentId, documentId));
  }
  await writeAudit(db, { actorId: actor.userId, action: "document.review", entityType: "document", entityId: documentId, before: { status: doc.status }, after: { status: decision } });
}
