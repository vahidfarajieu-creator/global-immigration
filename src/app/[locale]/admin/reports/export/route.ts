import { getTranslations } from "next-intl/server";
import type { NextRequest } from "next/server";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { csvResponse } from "@/lib/server/csv";
import { staffActionPrincipal } from "@/lib/server/session";
import { can } from "@/lib/rbac/permissions";
import { period, report, REPORTS, toCsv } from "@/modules/platform/reports";
import { reportLabels } from "../labels";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const p = await staffActionPrincipal().catch(() => null);
  const key = REPORTS.find((k) => k === req.nextUrl.searchParams.get("key"));
  if (!p || !can(p.roles, "report:read") || !(locale in LOCALES)) return new Response("Forbidden", { status: 403 });
  if (!key) return new Response("Not found", { status: 404 });
  const range = period(req.nextUrl.searchParams.get("from") ?? undefined, req.nextUrl.searchParams.get("to") ?? undefined);
  const rows = await asCurrentUser((tx) => report(tx, p, key, range));
  const t = await getTranslations({ locale, namespace: "ops" });
  const label = await reportLabels(locale);
  const money = rows.some((r) => r.extra);
  return csvResponse(`${key}-${range.from}-${range.to}`, toCsv([t(`reports.name.${key}`), money ? t("amount") : t("count"), ...(money ? [t("currency")] : [])], rows.map((r) => [label(key, r), r.value, ...(money ? [r.extra] : [])])));
}
