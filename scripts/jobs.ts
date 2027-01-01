/**
 * Scheduled jobs. Every job runs in its own transaction, so one failure does not stop the others; the exit code is 1
 * when any failed. Runs with the application role under row-level security, never as the database owner.
 *   DATABASE_URL=... SMTP_URL=... MAIL_FROM=... APP_URL=https://... node ops/jobs.mjs hourly|daily|sources
 * Without SMTP_URL no email is sent; in-app notifications still are.
 */
import nodemailer from "nodemailer";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/db/schema";
import { withRequestContext } from "../src/db/context";
import { applyRetention } from "../src/modules/compliance/registry";
import { sendExpiryReminders } from "../src/modules/employer/service";
import { reconcile, rollSubscriptions } from "../src/modules/finance/service";
import type { DbLike } from "../src/modules/identity/types";
import { checkSources, httpFetcher } from "../src/modules/intelligence/source-monitor";
import { gatewayFromEnv } from "../src/modules/payments/gateway";
import { appointmentReminders, licenceReminders, unreadMessageEmails, type JobMail } from "../src/modules/platform/jobs";

const which = process.argv[2];
if (!which || !["hourly", "daily", "sources"].includes(which)) throw new Error("usage: jobs hourly|daily|sources");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });
const base = process.env.APP_URL ?? "";
const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
let failed = false;

async function job(name: string, fn: (tx: DbLike, send: (m: JobMail) => Promise<void>) => Promise<unknown>) {
  const mails: JobMail[] = [];
  try {
    // Emails wait until the transaction is saved, so nobody is told about something that was rolled back.
    const r = await withRequestContext(db, { userId: null, roles: ["platform_admin", "compliance_admin"] }, (tx) => fn(tx as unknown as DbLike, async (m) => void mails.push(m)));
    console.log(JSON.stringify({ at: new Date().toISOString(), job: name, result: r }));
  } catch (e) {
    failed = true;
    console.error(JSON.stringify({ at: new Date().toISOString(), job: name, error: e instanceof Error ? e.message : String(e) }));
  }
  for (const m of mails) {
    let error: string | null = transport ? null : "smtp_not_configured";
    try {
      await transport?.sendMail({ from: process.env.MAIL_FROM, to: m.to, subject: m.subject, text: m.text });
    } catch (e) {
      error = e instanceof Error ? e.message.slice(0, 500) : "unknown";
    }
    await client`insert into email_logs (to_address, template_key, status, error, sent_at) values (${m.to}, ${m.templateKey}, ${error ? "failed" : "sent"}, ${error}, ${error ? null : new Date()})`;
  }
}

if (which === "hourly") {
  await job("unread-messages", (tx, send) => unreadMessageEmails(tx, send, new Date(), base));
  await job("appointment-reminders", (tx, send) => appointmentReminders(tx, send, new Date(), base));
} else if (which === "daily") {
  await job("permit-reminders", (tx, send) => sendExpiryReminders(tx, send, new Date(), base));
  await job("licence-reminders", (tx, send) => licenceReminders(tx, send, new Date(), base));
  await job("subscriptions", (tx) => rollSubscriptions(tx));
  await job("retention", (tx) => applyRetention(tx));
  let gw = null;
  try { gw = gatewayFromEnv(); } catch { console.log(JSON.stringify({ job: "payments", result: "online payment is off" })); }
  if (gw) await job("payments", (tx) => reconcile(tx, gw));
} else {
  await job("official-sources", (tx) => checkSources(tx, httpFetcher));
}
await client.end();
process.exit(failed ? 1 : 0);
