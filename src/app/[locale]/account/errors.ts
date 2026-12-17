import { getTranslations } from "next-intl/server";

export const ACCOUNT_ERRORS = [
  "invalid_input", "rate_limited", "weak_password", "invalid_token", "wrong_password", "invalid_code", "mfa_not_started",
  "mfa_already_enabled", "not_found", "mismatch", "already_member", "self_change", "not_assignable", "last_super_admin", "invalid_state",
] as const;

/** Translated error texts for ActionForm, built on the server. */
export async function accountErrors(): Promise<Record<string, string>> {
  const t = await getTranslations("account.errors");
  return Object.fromEntries(ACCOUNT_ERRORS.map((k) => [k, t(k)]));
}

export function emailAvailable() {
  return Boolean(process.env.SMTP_URL) || (Boolean(process.env.DEV_MAIL_DIR) && process.env.APP_ENV !== "production");
}
