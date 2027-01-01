import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip, DataTable, Hidden, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { listCommissions } from "@/modules/finance/service";
import { staffPage } from "../access";
import { commissionAction } from "../ops-actions";

export default async function CommissionsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "commission:manage");
  const t = await getTranslations("ops");
  const list = await asCurrentUser((tx) => listCommissions(tx));
  return (
    <div className="space-y-6">
      <OpsFlash q={q} />
      <PageTitle title={t("commissions.title")} lead={t("commissions.lead")} />
      <DataTable empty={t("none")} head={[t("appointments.professional"), t("invoice"), t("amount"), t("commissions.rate"), t("status"), ""]}
        rows={list.map((c) => ({ key: c.id, cells: [
          c.name ?? c.slug, <span key="i"><span className="font-mono" dir="ltr">{c.invoiceNumber}</span><span className="block text-xs text-muted">{formatDate(c.createdAt, locale, { dateStyle: "medium" })}</span></span>,
          formatMoney(c.amount, c.currency, locale), formatNumber(Number(c.rate), locale, { style: "percent", maximumFractionDigits: 2 }),
          <Chip key="s" tone={c.status === "paid_out" ? "ok" : c.status === "accrued" ? "todo" : "info"}>{t(`commissions.state.${c.status as "accrued"}`)}</Chip>,
          c.status === "accrued" ? <form key="a" action={commissionAction} className="flex justify-end gap-2"><Hidden locale={locale} back="admin/commissions" id={c.id} /><Button size="sm" name="status" value="paid_out">{t("commissions.markPaid")}</Button><Button size="sm" variant="secondary" name="status" value="void">{t("commissions.void")}</Button></form> : null,
        ] }))} />
    </div>
  );
}
