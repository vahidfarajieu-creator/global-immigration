/**
 * Daily job: permit expiry reminders (90/60/30/7/0 days). Safe to run more than once a day; each reminder is
 * recorded and never sent twice. Runs with the application role as platform staff (row-level security stays on).
 *   DATABASE_URL=... SMTP_URL=... MAIL_FROM=... APP_URL=https://... npx tsx scripts/send-reminders.ts
 * Without SMTP_URL the messages are printed instead of sent.
 */
import postgres from "postgres";
import nodemailer from "nodemailer";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { withRequestContext } from "../src/db/context";
import { sendExpiryReminders, type ReminderMail } from "../src/modules/employer/service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });
const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
const send = async (m: ReminderMail) => {
  if (!transport) return console.log(`[dry-run] to=${m.to} subject=${m.subject}`);
  await transport.sendMail({ from: process.env.MAIL_FROM, to: m.to, subject: m.subject, text: m.text });
};
const r = await withRequestContext(db, { userId: null, roles: ["platform_admin"] }, (tx) => sendExpiryReminders(tx as never, send, new Date(), process.env.APP_URL ?? ""));
console.log(JSON.stringify(r));
await client.end();
