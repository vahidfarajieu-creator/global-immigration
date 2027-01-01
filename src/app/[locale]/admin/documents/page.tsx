import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip, DataTable, inputClass, PageTitle, Tabs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { allDocuments, DOC_FILTERS } from "@/modules/platform/records";
import { staffPage } from "../access";

export default async function StaffDocumentsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ filter?: string; q?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "document:read:any");
  const t = await getTranslations("ops");
  const td = await getTranslations("documents");
  const filter = DOC_FILTERS.find((f) => f === sp.filter) ?? "to_review";
  const q = sp.q?.slice(0, 120) ?? "";
  const rows = await asCurrentUser((tx) => allDocuments(tx, p, filter, q));
  return (
    <div className="space-y-6">
      <PageTitle title={t("documents.title")} lead={t("documents.lead")} />
      <Tabs items={DOC_FILTERS.map((f) => ({ href: `/${locale}/admin/documents?filter=${f}`, label: t(`documents.filter.${f}`), on: f === filter }))} />
      <form method="get" className="flex max-w-xl gap-3"><input type="hidden" name="filter" value={filter} /><input name="q" defaultValue={q} placeholder={t("documents.searchHint")} aria-label={t("documents.searchHint")} className={inputClass} /><Button>{t("search")}</Button></form>
      <DataTable empty={t("none")} head={[t("documents.document"), t("documents.owner"), t("documents.case"), t("date"), t("documents.expires"), t("status")]}
        rows={rows.map((d) => ({ key: d.id, cells: [
          <span key="t"><a href={`/${locale}/files/${d.id}`} className="font-semibold text-gold-deep underline underline-offset-4">{d.title}</a><span className="block text-xs text-muted">{td(`types.${d.type}`)}</span></span>,
          <bdi key="o" dir="ltr">{d.owner ?? "—"}</bdi>, d.caseId ? <a key="c" href={`/${locale}/admin/cases/${d.caseId}`} className="font-mono text-gold-deep underline" dir="ltr">{d.caseRef}</a> : "—",
          formatDate(d.createdAt, locale, { dateStyle: "medium" }), d.expiresOn ? formatDate(d.expiresOn, locale, { dateStyle: "medium" }) : "—", <Chip key="s" tone={d.status === "accepted" ? "ok" : d.status === "rejected" || d.status === "expired" ? "warn" : "todo"}>{td(`status.${d.status}`)}</Chip>,
        ] }))} />
    </div>
  );
}
