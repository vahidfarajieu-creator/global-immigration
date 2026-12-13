import { auditLogs } from "@/db/schema";
import type { DbLike } from "@/modules/identity/types";

export interface AuditEntry {
  actorId: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}

/** row_hash/prev_hash are computed by the database trigger; the placeholder is overwritten. */
export async function writeAudit(db: DbLike, e: AuditEntry) {
  await db.insert(auditLogs).values({
    actorId: e.actorId,
    actorRole: e.actorRole ?? null,
    action: e.action,
    entityType: e.entityType,
    entityId: e.entityId ?? null,
    before: (e.before ?? null) as never,
    after: (e.after ?? null) as never,
    ipAddress: e.ipAddress ?? null,
    rowHash: "",
  });
}
