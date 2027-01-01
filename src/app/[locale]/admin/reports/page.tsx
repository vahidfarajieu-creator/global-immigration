import { getTranslations, setRequestLocale } from "next-intl/server";
import { inputClass, Labeled, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { period, report, reportsFor } from "@/modules/platform/reports";
import { staffPage } from "../access";
import { reportLabels } from "./labels";

export default async function ReportsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "report:read");
  const t = await getTranslations("ops");
  const label = await reportLabels(locale);
  const range = period(sp.from, sp.to);
  const all = await asCurrentUser(async (tx) => {
    const out = [];
    for (const key of reportsFor(p)) out.push({ key, rows: await report(tx, p, key, range) });
    return out;
  });
  return (
    <div className="space-y-6">
      <PageTitle title={t("reports.title")} lead={t("reports.lead")} />
      <form method="get" className="flex flex-wrap items-end gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
        <Labeled label={t("from")}><input type="date" name="from" defaultValue={range.from} dir="ltr" className={inputClass} /></Labeled>
        <Labeled label={t("to")}><input type="date" name="to" defaultValue={range.to} dir="ltr" className={inputClass} /></Labeled>
        <Button>{t("apply")}</Button>
      </form>
      <div className="grid gap-6 lg:grid-cols-2">
        {all.map(({ key, rows }) => {
          const max = Math.max(...rows.map((r) => r.value), 1);
          return (
            <section key={key} className="flex flex-col rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold">{t(`reports.name.${key}`)}</h2>
                {rows.length > 0 && <a className="text-xs font-semibold text-gold-deep underline underline-offset-4" href={`/${locale}/admin/reports/export?key=${key}&from=${range.from}&to=${range.to}`}>{t("export")}</a>}
              </div>
              {rows.length === 0 ? <p className="mt-4 text-sm text-muted">{t("reports.empty")}</p> : (
                <ul className="mt-4 space-y-3 text-sm">
                  {rows.map((r) => (
                    <li key={r.label}>
                      <div className="flex items-baseline justify-between gap-4"><span className="min-w-0 break-words" dir={key === "pages" ? "ltr" : "auto"}>{label(key, r)}</span><strong className="shrink-0">{r.extra ? formatMoney(r.value, r.extra, locale) : formatNumber(r.value, locale)}</strong></div>
                      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sky"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
