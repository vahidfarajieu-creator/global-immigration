import { getTranslations } from "next-intl/server";
import type { NextRequest } from "next/server";
import { LOCALES } from "@/i18n/locales";
import { csvResponse } from "@/lib/server/csv";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { writeAudit } from "@/modules/compliance/audit";
import * as em from "@/modules/employer/service";
import { toCsv } from "@/modules/platform/reports";

export const dynamic = "force-dynamic";
const KINDS = ["permits", "team", "cases", "invoices"] as const;

/** Employer reports for Excel. The service checks the HR role and only returns what employees agreed to share. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ locale: string; orgId: string }> }) {
  const { locale: raw, orgId } = await params;
  const locale = raw === "en" ? "en" : "fa";
  const p = await currentPrincipal();
  if (!p) return new Response("Forbidden", { status: 403 });
  const kind = KINDS.find((k) => k === req.nextUrl.searchParams.get("kind"));
  if (!kind || !/^[0-9a-f-]{36}$/i.test(orgId)) return new Response("Not found", { status: 404 });
  const t = await getTranslations({ locale, namespace: "employer" });
  const e = await getTranslations({ locale, namespace: "emp" });
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const col = (...k: string[]) => k.map((x) => e(`cols.${x}`));
  try {
    const body = await asCurrentUser(async (tx) => {
      await writeAudit(tx, { actorId: p.userId, action: "employer.export", entityType: "organisation", entityId: orgId, after: { kind } });
      if (kind === "permits") return toCsv(col("name", "email", "permit", "country", "expires", "days", "note"), (await em.listPermits(tx, p.userId, orgId)).map((x) => [x.name, x.email, t(`permitTypes.${x.permitType}`), region.of(x.countryCode) ?? x.countryCode, x.expiresOn, x.daysLeft, x.note]));
      if (kind === "team") return toCsv(col("name", "email", "role", "sharing"), (await em.listMembers(tx, p.userId, orgId)).map((x) => [x.name, x.email, t(`roles.${x.role}`), x.role === "employee" ? e(x.consentAt ? "cols.yes" : "cols.no") : ""]));
      if (kind === "cases") return toCsv(col("case", "name", "email", "country", "status", "deadline"), (await em.sharedCases(tx, p.userId, orgId)).map((x) => [x.reference, x.name, x.email, region.of(x.countryIso) ?? x.countryIso, t(`caseStatus.${x.status}`), x.nextDeadline?.slice(0, 10)]));
      return toCsv(col("number", "total", "currency", "status", "due"), (await em.orgInvoices(tx, p.userId, orgId)).map((x) => [x.number, Number(x.total), x.currency, t(`invoiceStatus.${x.status}`), x.dueAt?.toISOString().slice(0, 10)]));
    });
    return csvResponse(`${kind}-${new Date().toISOString().slice(0, 10)}`, body);
  } catch (err) {
    if (err instanceof em.EmployerError) return new Response("Forbidden", { status: 403 });
    throw err;
  }
}
