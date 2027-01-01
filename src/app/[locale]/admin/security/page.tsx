import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataTable, PageTitle } from "@/components/admin/ui";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { securityOverview } from "@/modules/platform/monitoring";
import { staffPage } from "../access";

export default async function SecurityPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await staffPage(locale, "security:monitor");
  const t = await getTranslations("ops");
  const s = await asCurrentUser((tx) => securityOverview(tx, p));
  const when = (d: Date) => formatDate(d, locale, { dateStyle: "medium", timeStyle: "short" });
  const mono = (v: string | null) => <span dir="ltr" className="break-all font-mono text-xs">{v ?? "—"}</span>;
  const tiles: [string, number, string, boolean][] = [["sessions", s.activeSessions, "user", false], ["noMfa", s.noMfa.length, "lock", true], ["refusedN", s.refused.length, "shield", true], ["errorsN", s.errors.length, "alert", true]];
  return (
    <div className="space-y-10">
      <PageTitle title={t("security.title")} lead={t("security.lead")} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([k, n, icon, bad]) => <li key={k} className="flex items-center gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm"><Icon name={icon} className={`h-11 w-11 shrink-0 rounded-xl p-2.5 ${bad && n > 0 ? "bg-danger/10 text-danger" : "bg-sky text-ink"}`} /><span><span className="block text-2xl font-bold">{formatNumber(n, locale)}</span><span className="block text-sm text-muted">{t(`security.${k}`)}</span></span></li>)}
      </ul>
      {s.noMfa.length > 0 && <section className="space-y-3"><h2 className="text-xl font-bold">{t("security.noMfa")}</h2><p className="text-sm text-muted">{t("security.noMfaLead")}</p><ul className="flex flex-wrap gap-2">{s.noMfa.map((e) => <li key={e} dir="ltr" className="rounded-full border border-line bg-paper px-4 py-1.5 text-sm">{e}</li>)}</ul></section>}
      <section className="space-y-3"><h2 className="text-xl font-bold">{t("security.failed")}</h2>
        {s.failed === null ? <p className="text-sm text-muted">{t("security.failedLimited")}</p> : <DataTable empty={t("none")} head={[t("security.ip"), t("count"), t("security.last")]} rows={s.failed.map((f, i) => ({ key: String(i), cells: [mono(f.ip), formatNumber(f.n, locale), when(f.last)] }))} />}
      </section>
      <section className="space-y-3"><h2 className="text-xl font-bold">{t("security.refused")}</h2>
        <DataTable empty={t("none")} head={[t("person"), t("security.what"), t("reason"), t("security.ip"), t("date")]} rows={s.refused.map((r) => ({ key: String(r.id), cells: [mono(r.email), mono(r.resourceType), mono(r.reason), mono(r.ip), when(r.createdAt)] }))} />
      </section>
      <section className="space-y-3"><h2 className="text-xl font-bold">{t("security.errors")}</h2>
        <DataTable empty={t("none")} head={[t("security.message"), t("security.where"), t("count"), t("security.last")]} rows={s.errors.map((e, i) => ({ key: String(i), cells: [mono(e.message), mono(e.path), formatNumber(e.n, locale), when(e.last)] }))} />
      </section>
    </div>
  );
}
