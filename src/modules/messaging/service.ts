import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { attachments, cases, conversationParticipants, conversations, documents, documentVersions, messages, organisations, professionals, profiles } from "@/db/schema";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

/**
 * Secure messages inside the platform. Four kinds: a case thread (client and the assigned team), support (a user and
 * our staff), an enquiry to a professional, and an employer's HR team with our staff. The database decides who may
 * read or write (drizzle/0015); message texts are never emailed.
 */
export class MessageError extends Error {
  constructor(public code: "not_found" | "closed" | "forbidden" | "invalid_input") {
    super(code);
  }
}
export const KINDS = ["case", "support", "enquiry", "employer"] as const;
export type ConversationKind = (typeof KINDS)[number];

const bodyText = z.string().trim().min(1).max(8000);
export const startInput = z.object({
  kind: z.enum(KINDS),
  subject: z.string().trim().min(2).max(200),
  body: bodyText,
  caseId: z.uuid().optional(),
  organisationId: z.uuid().optional(),
  professionalId: z.uuid().optional(),
});

function denied(e: unknown): never {
  const m = `${(e as Error)?.message ?? ""} ${(e as { cause?: Error })?.cause?.message ?? ""}`;
  if (m.includes("row-level security") || m.includes("conversations_kind_subject")) throw new MessageError("forbidden");
  throw e;
}

export async function startConversation(db: DbLike, userId: string, input: z.input<typeof startInput>) {
  const d = startInput.parse(input);
  const id = randomUUID();
  const target = { caseId: d.kind === "case" ? d.caseId : null, organisationId: d.kind === "employer" ? d.organisationId : null, professionalId: d.kind === "enquiry" ? d.professionalId : null };
  try {
    await db.insert(conversations).values({ id, kind: d.kind, subject: d.subject, createdBy: userId, ...target });
  } catch (e) {
    denied(e);
  }
  await sendMessage(db, userId, id, d.body);
  await writeAudit(db, { actorId: userId, action: "message.conversation.start", entityType: "conversation", entityId: id, after: { kind: d.kind } });
  return id;
}

/** The case's message thread, created on first use. */
export async function caseConversation(db: DbLike, userId: string, caseId: string) {
  const [c] = await db.select({ id: conversations.id }).from(conversations)
    .where(and(eq(conversations.caseId, caseId), eq(conversations.kind, "case"), isNull(conversations.closedAt))).orderBy(asc(conversations.createdAt)).limit(1);
  if (c) return c.id;
  const [k] = await db.select({ ref: cases.reference }).from(cases).where(eq(cases.id, caseId));
  if (!k) throw new MessageError("not_found");
  const id = randomUUID();
  try {
    await db.insert(conversations).values({ id, kind: "case", caseId, subject: k.ref, createdBy: userId });
  } catch (e) {
    denied(e);
  }
  return id;
}

export async function sendMessage(db: DbLike, userId: string, conversationId: string, body: string, documentId?: string | null) {
  const text = bodyText.parse(body);
  const [c] = await db.select({ id: conversations.id, closedAt: conversations.closedAt, caseId: conversations.caseId }).from(conversations).where(eq(conversations.id, conversationId));
  if (!c) throw new MessageError("not_found");
  if (c.closedAt) throw new MessageError("closed");
  const id = randomUUID();
  try {
    await db.insert(messages).values({ id, conversationId, senderId: userId, body: text });
    if (documentId) {
      if (!c.caseId) throw new MessageError("invalid_input");
      const [v] = await db.select({ id: documentVersions.id }).from(documentVersions).innerJoin(documents, eq(documents.id, documentVersions.documentId))
        .where(and(eq(documents.id, documentId), eq(documents.caseId, c.caseId))).orderBy(desc(documentVersions.versionNumber)).limit(1);
      if (!v) throw new MessageError("not_found");
      await db.insert(attachments).values({ messageId: id, documentVersionId: v.id });
    }
  } catch (e) {
    denied(e);
  }
  await markRead(db, userId, conversationId);
  return id;
}

export async function markRead(db: DbLike, userId: string, conversationId: string, now = new Date()) {
  await db.insert(conversationParticipants).values({ conversationId, userId, lastReadAt: now })
    .onConflictDoUpdate({ target: [conversationParticipants.conversationId, conversationParticipants.userId], set: { lastReadAt: now } });
  // The bell clears too once the conversation was opened.
  await db.execute(sql`update notifications set read_at = now() where user_id = ${userId} and template_key = 'message' and read_at is null and link_path like ${`%/messages/${conversationId}`}`);
}

export async function setClosed(db: DbLike, userId: string, conversationId: string, closed: boolean) {
  const r = await db.update(conversations).set({ closedAt: closed ? new Date() : null }).where(eq(conversations.id, conversationId)).returning({ id: conversations.id });
  if (!r.length) throw new MessageError("not_found");
  await writeAudit(db, { actorId: userId, action: closed ? "message.conversation.close" : "message.conversation.reopen", entityType: "conversation", entityId: conversationId });
}

/** Conversations the caller may read, newest first. `scope: "mine"` leaves out threads a staff member only sees because of their role. */
export async function listConversations(db: DbLike, userId: string, opts: { kind?: ConversationKind; scope?: "mine" | "all"; caseId?: string; organisationId?: string } = {}) {
  const mine = sql`(${conversations.createdBy} = ${userId} or ${conversations.professionalId} = app_professional_id()
    or exists (select 1 from ${cases} k where k.id = ${conversations.caseId} and (k.client_id = app_client_id() or app_is_assigned_to_case(k.id)))
    or app_is_org_admin(${conversations.organisationId}))`;
  return db.select({
    id: conversations.id, kind: conversations.kind, subject: conversations.subject, closedAt: conversations.closedAt, lastMessageAt: conversations.lastMessageAt, createdAt: conversations.createdAt,
    caseRef: cases.reference, orgName: organisations.legalName,
    professionalName: sql<string | null>`(select pr.display_name from ${professionals} p join ${profiles} pr on pr.user_id = p.user_id where p.id = ${conversations.professionalId})`,
    starterName: sql<string | null>`(select pr.display_name from ${profiles} pr where pr.user_id = ${conversations.createdBy})`,
    unread: sql<number>`(select count(*)::int from ${messages} m where m.conversation_id = ${conversations.id} and m.sender_id <> ${userId}
      and m.created_at > coalesce((select cp.last_read_at from ${conversationParticipants} cp where cp.conversation_id = ${conversations.id} and cp.user_id = ${userId}), 'epoch'::timestamptz))`,
  })
    .from(conversations)
    .leftJoin(cases, eq(cases.id, conversations.caseId))
    .leftJoin(organisations, eq(organisations.id, conversations.organisationId))
    .where(and(
      opts.scope === "all" ? undefined : mine,
      opts.kind ? eq(conversations.kind, opts.kind) : undefined,
      opts.caseId ? eq(conversations.caseId, opts.caseId) : undefined,
      opts.organisationId ? eq(conversations.organisationId, opts.organisationId) : undefined,
      // A case thread is created when someone opens it; hide it until something was said.
      sql`${conversations.lastMessageAt} is not null`,
    ))
    .orderBy(sql`${conversations.closedAt} is not null`, desc(conversations.lastMessageAt)).limit(100);
}

export async function getConversation(db: DbLike, conversationId: string) {
  const [c] = await db.select({ id: conversations.id, kind: conversations.kind, subject: conversations.subject, caseId: conversations.caseId, organisationId: conversations.organisationId, closedAt: conversations.closedAt, createdBy: conversations.createdBy, professionalUserId: professionals.userId, caseRef: cases.reference })
    .from(conversations).leftJoin(cases, eq(cases.id, conversations.caseId)).leftJoin(professionals, eq(professionals.id, conversations.professionalId))
    .where(eq(conversations.id, conversationId));
  if (!c) return null;
  const rows = await db.select({ id: messages.id, body: messages.body, senderId: messages.senderId, createdAt: messages.createdAt, senderName: profiles.displayName, fromStaff: sql<boolean>`app_user_is_staff(${messages.senderId})` })
    .from(messages).leftJoin(profiles, eq(profiles.userId, messages.senderId)).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt)).limit(500);
  const files = await db.select({ messageId: attachments.messageId, documentId: documents.id, title: documents.title })
    .from(attachments).innerJoin(messages, eq(messages.id, attachments.messageId)).innerJoin(documentVersions, eq(documentVersions.id, attachments.documentVersionId)).innerJoin(documents, eq(documents.id, documentVersions.documentId))
    .where(eq(messages.conversationId, conversationId));
  const attachable = c.caseId ? await db.select({ id: documents.id, title: documents.title }).from(documents).where(and(eq(documents.caseId, c.caseId), isNull(documents.deletedAt))).orderBy(desc(documents.createdAt)).limit(50) : [];
  return { ...c, messages: rows.map((m) => ({ ...m, files: files.filter((f) => f.messageId === m.id) })), attachable };
}

export async function unreadMessages(db: DbLike, userId: string) {
  const list = await listConversations(db, userId);
  return list.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0);
}
