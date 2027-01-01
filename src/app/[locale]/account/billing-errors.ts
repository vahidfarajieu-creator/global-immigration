import { getTranslations } from "next-intl/server";

export const BILLING_ERRORS = ["invalid_input", "not_found", "not_payable", "currency_not_online", "gateway_failed", "verify_failed", "rate_limited", "slot_taken", "not_allowed", "no_client", "in_past", "sign_in"] as const;

export async function billingErrors(): Promise<Record<string, string>> {
  const t = await getTranslations("billing.errors");
  return Object.fromEntries(BILLING_ERRORS.map((k) => [k, t(k)]));
}
