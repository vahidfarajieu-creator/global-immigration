import { and, asc, eq, gte, sql } from "drizzle-orm";
import { appointments, availability, clients, professionals, professionalServices, profiles } from "@/db/schema";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

/**
 * Consultation booking. Professionals publish weekly hours; clients request a free slot; the professional confirms.
 * A database trigger (drizzle/0012) blocks double booking and any status change that is not allowed.
 */
export class AppointmentError extends Error {
  constructor(public code: "not_found" | "slot_taken" | "not_allowed" | "invalid_input" | "no_client" | "in_past") {
    super(code);
  }
}
export const SLOT_MINUTES = 30;
export const BOOK_AHEAD_DAYS = 30;
const MIN = 60_000;

function mapDb(e: unknown): never {
  const m = `${(e as Error)?.message ?? ""} ${(e as { cause?: Error })?.cause?.message ?? ""}`;
  if (m.includes("slot_taken")) throw new AppointmentError("slot_taken");
  if (m.includes("appointment_transition") || m.includes("appointment_immutable") || m.includes("row-level security")) throw new AppointmentError("not_allowed");
  throw e;
}

// ---------- Weekly hours (professional) ----------

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export async function addHours(db: DbLike, professionalId: string, input: { weekday: number; start: string; end: string; timezone?: string }) {
  if (!Number.isInteger(input.weekday) || input.weekday < 1 || input.weekday > 7 || !TIME.test(input.start) || !TIME.test(input.end) || input.end <= input.start) {
    throw new AppointmentError("invalid_input");
  }
  await db.insert(availability).values({ professionalId, weekday: input.weekday, startTime: input.start, endTime: input.end, timezone: input.timezone || "Asia/Tehran" });
}
export async function removeHours(db: DbLike, professionalId: string, id: string) {
  await db.delete(availability).where(and(eq(availability.id, id), eq(availability.professionalId, professionalId)));
}
export async function listHours(db: DbLike, professionalId: string) {
  return db.select().from(availability).where(eq(availability.professionalId, professionalId)).orderBy(asc(availability.weekday), asc(availability.startTime));
}

// ---------- Free slots ----------

/** Wall-clock time in a time zone → UTC Date (handles DST by one correction pass). */
export function zonedToUtc(date: string, time: string, tz: string) {
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  const asLocal = new Date(`${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:00Z`);
  return new Date(guess.getTime() - (asLocal.getTime() - guess.getTime()));
}
function isoWeekday(date: string) {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Free 30-minute slots of a published professional over the next `days` days, starting tomorrow. */
export async function freeSlots(db: DbLike, professionalId: string, now = new Date(), days = 14) {
  const hours = await listHours(db, professionalId);
  if (!hours.length) return [];
  const from = new Date(now.getTime() + 2 * 60 * MIN);
  const to = new Date(now.getTime() + (days + 1) * 1440 * MIN);
  const busyRows = (await db.execute(sql`select starts_at, ends_at from app_professional_busy(${professionalId}, ${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz)`)) as unknown as { starts_at: string | Date; ends_at: string | Date }[];
  const busy = busyRows.map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()] as const);
  const out: { startsAt: Date; endsAt: Date }[] = [];
  for (let d = 0; d <= days; d++) {
    const day = new Date(now.getTime() + d * 1440 * MIN).toISOString().slice(0, 10);
    const wd = isoWeekday(day);
    for (const h of hours.filter((x) => x.weekday === wd)) {
      const start = zonedToUtc(day, h.startTime.slice(0, 5), h.timezone).getTime();
      const end = zonedToUtc(day, h.endTime.slice(0, 5), h.timezone).getTime();
      for (let s = start; s + SLOT_MINUTES * MIN <= end; s += SLOT_MINUTES * MIN) {
        const e = s + SLOT_MINUTES * MIN;
        if (s < from.getTime() || e > to.getTime()) continue;
        if (busy.some(([bs, be]) => bs < e && be > s)) continue;
        out.push({ startsAt: new Date(s), endsAt: new Date(e) });
      }
    }
  }
  return out.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

// ---------- Booking ----------

export async function requestAppointment(db: DbLike, actorId: string, input: { professionalId: string; startsAt: Date; serviceId?: string | null }, now = new Date()) {
  if (Number.isNaN(input.startsAt.getTime())) throw new AppointmentError("invalid_input");
  if (input.startsAt.getTime() < now.getTime()) throw new AppointmentError("in_past");
  const [c] = await db.select({ id: clients.id }).from(clients).where(eq(clients.userId, actorId));
  if (!c) throw new AppointmentError("no_client");
  const free = await freeSlots(db, input.professionalId, now, BOOK_AHEAD_DAYS);
  let minutes = SLOT_MINUTES;
  if (input.serviceId) {
    const [svc] = await db.select({ duration: professionalServices.durationMinutes }).from(professionalServices)
      .where(and(eq(professionalServices.id, input.serviceId), eq(professionalServices.professionalId, input.professionalId), eq(professionalServices.isActive, true)));
    if (!svc) throw new AppointmentError("invalid_input");
    minutes = svc.duration ?? SLOT_MINUTES;
  }
  // A longer consultation needs every half hour it covers to be free.
  const starts = new Set(free.map((s) => s.startsAt.getTime()));
  for (let m = 0; m < minutes; m += SLOT_MINUTES) if (!starts.has(input.startsAt.getTime() + m * MIN)) throw new AppointmentError("slot_taken");
  const slot = { startsAt: input.startsAt, endsAt: new Date(input.startsAt.getTime() + minutes * MIN) };
  try {
    const [a] = await db.insert(appointments).values({
      professionalId: input.professionalId, clientId: c.id, startsAt: slot.startsAt, endsAt: slot.endsAt, status: "requested",
      professionalServiceId: input.serviceId || null,
    }).returning({ id: appointments.id });
    if (!a) throw new AppointmentError("not_allowed");
    await writeAudit(db, { actorId, action: "appointment.request", entityType: "appointment", entityId: a.id, after: { professionalId: input.professionalId, startsAt: slot.startsAt } });
    return a.id;
  } catch (e) {
    mapDb(e);
  }
}

export type AppointmentStatus = "requested" | "confirmed" | "completed" | "cancelled" | "no_show";
export async function setStatus(db: DbLike, actorId: string, id: string, status: AppointmentStatus, meetingUrl?: string | null) {
  const [a] = await db.select({ status: appointments.status }).from(appointments).where(eq(appointments.id, id));
  if (!a) throw new AppointmentError("not_found");
  const url = meetingUrl?.trim();
  if (url && !/^https:\/\/\S{4,500}$/.test(url)) throw new AppointmentError("invalid_input");
  try {
    const r = await db.update(appointments).set({ status, ...(url ? { meetingUrl: url } : {}) }).where(eq(appointments.id, id)).returning({ id: appointments.id });
    if (!r.length) throw new AppointmentError("not_allowed");
  } catch (e) {
    if (e instanceof AppointmentError) throw e;
    mapDb(e);
  }
  await writeAudit(db, { actorId, action: `appointment.${status}`, entityType: "appointment", entityId: id, before: { status: a.status }, after: { status } });
}

/** Appointments of the caller: as client, and as professional when they have a profile. RLS filters rows. */
export async function myAppointments(db: DbLike, now = new Date()) {
  return db.select({
    id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status, meetingUrl: appointments.meetingUrl,
    professionalId: appointments.professionalId, professionalName: profiles.displayName, professionalSlug: professionals.slug,
    asProfessional: sql<boolean>`${appointments.professionalId} = app_professional_id()`,
    clientEmail: sql<string | null>`app_appointment_client_email(${appointments.id})`,
    serviceTitle: professionalServices.title,
  })
    .from(appointments)
    .innerJoin(professionals, eq(professionals.id, appointments.professionalId))
    .leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .leftJoin(professionalServices, eq(professionalServices.id, appointments.professionalServiceId))
    .where(gte(appointments.endsAt, new Date(now.getTime() - 60 * 1440 * MIN)))
    .orderBy(asc(appointments.startsAt));
}

/** Every appointment, for the office. Row-level security limits this to platform staff and caseworkers. */
export async function allAppointments(db: DbLike, filter: { from?: Date; status?: AppointmentStatus } = {}) {
  return db.select({
    id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status, meetingUrl: appointments.meetingUrl, invoiceId: appointments.invoiceId,
    professionalName: profiles.displayName, professionalSlug: professionals.slug, clientEmail: sql<string | null>`app_appointment_client_email(${appointments.id})`, serviceTitle: professionalServices.title,
  })
    .from(appointments)
    .innerJoin(professionals, eq(professionals.id, appointments.professionalId))
    .leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .leftJoin(professionalServices, eq(professionalServices.id, appointments.professionalServiceId))
    .where(and(filter.from ? gte(appointments.endsAt, filter.from) : undefined, filter.status ? eq(appointments.status, filter.status) : undefined))
    .orderBy(asc(appointments.startsAt)).limit(300);
}

const icsTime = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const icsText = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
/** One appointment as an iCalendar file that Google Calendar, Outlook and phones can open. */
export function toIcs(a: { id: string; startsAt: Date; endsAt: Date; status: string; meetingUrl: string | null }, text: { summary: string; description: string }, now = new Date()) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Global Immigration//Appointments//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${a.id}@global-immigration`, `DTSTAMP:${icsTime(now)}`, `DTSTART:${icsTime(a.startsAt)}`, `DTEND:${icsTime(a.endsAt)}`,
    `SUMMARY:${icsText(text.summary)}`, `DESCRIPTION:${icsText(text.description)}`, ...(a.meetingUrl ? [`URL:${a.meetingUrl}`] : []),
    `STATUS:${a.status === "confirmed" ? "CONFIRMED" : a.status === "cancelled" ? "CANCELLED" : "TENTATIVE"}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1H", `DESCRIPTION:${icsText(text.summary)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
