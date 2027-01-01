import { and, asc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { appointments, cases, clients, documentRequests, invoices, professionals } from "@/db/schema";
import type { DbLike } from "@/modules/identity/types";
import { unreadMessages } from "@/modules/messaging/service";

/** What needs the signed-in person's attention, for the top of their account page. */
export async function myToday(db: DbLike, userId: string, now = new Date()) {
  const count = sql<number>`count(*)::int`;
  const [docs] = await db.select({ n: count, due: sql<string | null>`min(${documentRequests.dueAt})::text` }).from(documentRequests).innerJoin(cases, eq(cases.id, documentRequests.caseId)).innerJoin(clients, eq(clients.id, cases.clientId))
    .where(and(eq(clients.userId, userId), isNull(cases.deletedAt), inArray(documentRequests.status, ["requested", "overdue"])));
  const [next] = await db.select({ startsAt: appointments.startsAt }).from(appointments).innerJoin(professionals, eq(professionals.id, appointments.professionalId)).innerJoin(clients, eq(clients.id, appointments.clientId))
    .where(and(eq(appointments.status, "confirmed"), gt(appointments.startsAt, now), or(eq(clients.userId, userId), eq(professionals.userId, userId)))).orderBy(asc(appointments.startsAt)).limit(1);
  const [unpaid] = await db.select({ n: count }).from(invoices).innerJoin(clients, eq(clients.id, invoices.clientId)).where(and(eq(clients.userId, userId), inArray(invoices.status, ["issued", "partially_paid"])));
  return { messages: await unreadMessages(db, userId), documents: docs?.n ?? 0, documentsDue: docs?.due ? new Date(docs.due) : null, nextAppointment: next?.startsAt ?? null, unpaid: unpaid?.n ?? 0 };
}
