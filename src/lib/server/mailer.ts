import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { emailLogs } from "@/db/schema";
import { serverEnv } from "@/lib/env/server";
import { randomToken } from "@/lib/crypto";
import type { DbLike } from "@/modules/identity/types";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  templateKey: string;
}
export type MailResult = { status: "sent" | "dev_file" | "not_configured" | "failed" };

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

/**
 * Sends one email. Without SMTP, development writes the message to DEV_MAIL_DIR; production reports
 * "not_configured" so the UI can say email is not available yet. Message bodies are never stored in the
 * database (they can contain sign-in links); only the delivery log is.
 */
export async function sendMail(db: DbLike, mail: Mail): Promise<MailResult> {
  const env = serverEnv();
  let status: MailResult["status"];
  let error: string | null = null;
  if (env.SMTP_URL) {
    try {
      transport ??= nodemailer.createTransport(env.SMTP_URL);
      await transport.sendMail({ from: env.MAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text });
      status = "sent";
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message.slice(0, 500) : "unknown";
    }
  } else if (env.DEV_MAIL_DIR && env.APP_ENV !== "production") {
    await mkdir(env.DEV_MAIL_DIR, { recursive: true });
    const file = path.join(env.DEV_MAIL_DIR, `${Date.now()}-${randomToken(6)}.json`);
    await writeFile(file, JSON.stringify(mail, null, 2), { mode: 0o600 });
    status = "dev_file";
  } else {
    status = "not_configured";
  }
  await db.insert(emailLogs).values({
    toAddress: mail.to,
    templateKey: mail.templateKey,
    status: status === "sent" || status === "dev_file" ? "sent" : "failed",
    error: status === "not_configured" ? "smtp_not_configured" : error,
    sentAt: status === "sent" || status === "dev_file" ? new Date() : null,
  });
  return { status };
}
