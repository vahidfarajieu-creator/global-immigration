import { requireCaseWorker } from "@/lib/server/session";

/** Case managers (any case), caseworkers and verified professionals (assigned cases; row-level security limits them). */
export const requireCaseStaff = requireCaseWorker;

export async function caseErrors() {
  const { getTranslations } = await import("next-intl/server");
  const t = await getTranslations("cases.errors");
  const td = await getTranslations("documents.errors");
  const keys = ["invalid_input", "forbidden", "not_found", "client_not_found", "country_not_found", "route_mismatch", "invalid_transition", "reason_required", "not_assignable", "already_assigned", "case_closed", "not_verified_for_country"] as const;
  return { ...Object.fromEntries(keys.map((k) => [k, t(k)])), request_closed: td("request_closed") } as Record<string, string>;
}
