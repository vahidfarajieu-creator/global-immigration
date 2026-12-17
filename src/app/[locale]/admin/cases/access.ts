import { redirect } from "next/navigation";
import { can } from "@/lib/rbac/permissions";
import { requireStaff } from "@/lib/server/session";

/** Staff who work on cases: managers (any case) and caseworkers (assigned cases; row-level security limits them). */
export async function requireCaseStaff(locale: string) {
  const p = await requireStaff(locale);
  if (!can(p.roles, "case:read:any") && !can(p.roles, "case:read:assigned")) redirect(`/${locale}/forbidden`);
  return p;
}

export async function caseErrors() {
  const { getTranslations } = await import("next-intl/server");
  const t = await getTranslations("cases.errors");
  const td = await getTranslations("documents.errors");
  const keys = ["invalid_input", "forbidden", "not_found", "client_not_found", "country_not_found", "route_mismatch", "invalid_transition", "reason_required", "not_assignable", "already_assigned", "case_closed"] as const;
  return { ...Object.fromEntries(keys.map((k) => [k, t(k)])), request_closed: td("request_closed") } as Record<string, string>;
}
