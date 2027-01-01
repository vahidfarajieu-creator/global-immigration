import { and, eq, gt, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { appointments, clients, countries, notifications, professionalJurisdictions, professionals, profiles, registrations, users } from "@/db/schema";
import type { DbLike } from "@/modules/identity/types";

/**
 * Scheduled reminders. Each is safe to run again: what was already announced is found in the notifications table.
 * Emails never contain message texts or case details, only that something is waiting and where to sign in.
 */
export interface JobMail { to: string; subject: string; text: string; templateKey: string }
export type Send = (m: JobMail) => Promise<unknown>;
const DAY = 86_400_000;
const LICENCE_DAYS = [60, 30, 7, 0] as const;

async function announce(db: DbLike, userId: string, templateKey: string, key: string, payload: Record<string, unknown>, linkPath: string) {
  const [seen] = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.templateKey, templateKey), sql`${notifications.payload}->>'once' = ${key}`)).limit(1);
  if (seen) return false;
  await db.insert(notifications).values({ userId, channel: "in_app", templateKey, payload: { ...payload, once: key }, linkPath, status: "sent" });
  return true;
}

/** Tells an adviser that a verified licence runs out soon. Once it has, the country disappears from their public profile by itself. */
export async function licenceReminders(db: DbLike, send: Send, now = new Date(), baseUrl = "") {
  const today = now.toISOString().slice(0, 10);
  const rows = await db.select({ id: professionalJurisdictions.id, validTo: professionalJurisdictions.validTo, iso: countries.isoCode, number: registrations.registrationNumber, userId: professionals.userId, email: users.email })
    .from(professionalJurisdictions).innerJoin(professionals, eq(professionals.id, professionalJurisdictions.professionalId)).innerJoin(users, eq(users.id, professionals.userId)).innerJoin(countries, eq(countries.id, professionalJurisdictions.countryId)).leftJoin(registrations, eq(registrations.id, professionalJurisdictions.registrationId))
    .where(and(isNotNull(professionalJurisdictions.verifiedAt), isNotNull(professionalJurisdictions.validTo), sql`${professionalJurisdictions.validTo} between ${today}::date and ${today}::date + 60`));
  let sent = 0;
  for (const r of rows) {
    const left = Math.round((Date.parse(`${r.validTo}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
    const step = [...LICENCE_DAYS].reverse().find((d) => left <= d);
    if (step === undefined) continue;
    if (!(await announce(db, r.userId, "licence_expiry", `${r.id}:${r.validTo}:${step}`, { number: r.number, countryCode: r.iso, validTo: r.validTo }, "/account/professional"))) continue;
    await send({ to: r.email, templateKey: "licence_expiry", subject: `یادآوری انقضای مجوز / Licence expiry: ${r.iso} ${r.validTo}`, text: `مجوز شما برای ${r.iso} در تاریخ ${r.validTo} به پایان می‌رسد. پس از آن، این کشور در نمایهٔ عمومی شما نمایش داده نمی‌شود.\nYour licence for ${r.iso} ends on ${r.validTo}. After that, this country is no longer shown on your public profile.\n\n${baseUrl}/fa/account/professional` });
    sent++;
  }
  return { checked: rows.length, sent };
}

/** Confirmed consultations in the next 24 hours: one reminder to the client and one to the adviser. */
export async function appointmentReminders(db: DbLike, send: Send, now = new Date(), baseUrl = "") {
  const rows = await db.select({ id: appointments.id, startsAt: appointments.startsAt, clientUser: clients.userId, proUser: professionals.userId, pro: profiles.displayName })
    .from(appointments).innerJoin(clients, eq(clients.id, appointments.clientId)).innerJoin(professionals, eq(professionals.id, appointments.professionalId)).leftJoin(profiles, eq(profiles.userId, professionals.userId))
    .where(and(eq(appointments.status, "confirmed"), gt(appointments.startsAt, now), lte(appointments.startsAt, new Date(now.getTime() + DAY))));
  const time = (d: Date, l: string) => new Intl.DateTimeFormat(l, { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tehran" }).format(d);
  let sent = 0;
  for (const a of rows) {
    for (const uid of [a.clientUser, a.proUser]) {
      if (!(await announce(db, uid, "appointment_reminder", `${a.id}:${a.startsAt.toISOString()}`, { startsAt: a.startsAt.toISOString() }, "/account/appointments"))) continue;
      const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, uid));
      if (u) await send({ to: u.email, templateKey: "appointment_reminder", subject: "یادآوری وقت مشاوره / Consultation reminder", text: `زمان مشاورهٔ شما: ${time(a.startsAt, "fa-IR")} (به وقت تهران)\nYour consultation: ${time(a.startsAt, "en-GB")} (Tehran time)\n\n${baseUrl}/fa/account/appointments` });
      sent++;
    }
  }
  return { checked: rows.length, sent };
}

/** One email per person about messages that stayed unread for an hour. The text itself is only shown after signing in. */
export async function unreadMessageEmails(db: DbLike, send: Send, now = new Date(), baseUrl = "") {
  const rows = await db.select({ id: notifications.id, email: users.email, userId: users.id }).from(notifications).innerJoin(users, eq(users.id, notifications.userId))
    .where(and(eq(notifications.templateKey, "message"), eq(notifications.channel, "in_app"), sql`${notifications.readAt} is null`, sql`not (coalesce(${notifications.payload}, '{}'::jsonb) ? 'emailed')`, lte(notifications.createdAt, new Date(now.getTime() - 3_600_000)), eq(users.status, "active"))).limit(1000);
  const byUser = new Map<string, typeof rows>();
  for (const r of rows) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  for (const list of byUser.values()) {
    await send({ to: list[0]!.email, templateKey: "unread_message", subject: "پیام تازه دارید / You have a new message", text: `در حساب خود ${list.length} گفتگوی خوانده‌نشده دارید. برای حفظ محرمانگی، متن پیام در ایمیل نوشته نمی‌شود.\nYou have ${list.length} unread conversation(s). To keep them private, the texts are not sent by email.\n\n${baseUrl}/fa/account/messages` });
    await db.update(notifications).set({ payload: sql`coalesce(${notifications.payload}, '{}'::jsonb) || '{"emailed":true}'::jsonb` }).where(inArray(notifications.id, list.map((r) => r.id)));
  }
  return { people: byUser.size };
}
