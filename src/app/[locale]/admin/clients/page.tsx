import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataTable, inputClass, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { searchClients } from "@/modules/platform/records";
import { staffPage } from "../access";

export default async function ClientsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const q = (await searchParams).q?.slice(0, 120) ?? "";
  setRequestLocale(locale);
  const p = await staffPage(locale, "client:read:any");
  const t = await getTranslations("ops");
  const rows = await asCurrentUser((tx) => searchClients(tx, p, q));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  return (
    <div className="space-y-6">
      <PageTitle title={t("clients.title")} lead={t("clients.lead")} />
      <form method="get" className="flex max-w-xl gap-3"><input name="q" defaultValue={q} placeholder={t("clients.searchHint")} aria-label={t("clients.searchHint")} className={inputClass} /><Button>{t("search")}</Button></form>
      <DataTable empty={t("none")} head={[t("clients.name"), "", t("clients.residence"), t("clients.cases"), t("clients.since")]}
        rows={rows.map((c) => ({ key: c.id, cells: [
          <a key="n" href={`/${locale}/admin/clients/${c.id}`} className="font-semibold text-gold-deep underline underline-offset-4">{c.name || t("open")}</a>, <bdi key="e" dir="ltr">{c.email}</bdi>,
          c.residence ? region.of(c.residence) ?? c.residence : "—", formatNumber(c.cases, locale), formatDate(c.createdAt, locale, { dateStyle: "medium" }),
        ] }))} />
    </div>
  );
}
