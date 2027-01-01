import { getTranslations } from "next-intl/server";

export const EMPLOYER_ERRORS = ["invalid_input", "not_found", "forbidden", "duplicate", "already_member", "invitation_closed", "not_verified", "not_employee", "invalid_state"] as const;

export async function employerErrors(): Promise<Record<string, string>> {
  const t = await getTranslations("employer.errors");
  return Object.fromEntries(EMPLOYER_ERRORS.map((k) => [k, t(k)]));
}
