import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip, DataTable, PageTitle, Tabs } from "@/components/admin/ui";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { allSources } from "@/modules/platform/records";
import { staffPage } from "../access";

const FILTERS = ["all", "unverified", "attention"] as const;
export default async function SourcesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ filter?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "route:draft", "route:verify");
  const t = await getTranslations("ops");
  const filter = FILTERS.find((f) => f === sp.filter) ?? "all";
  const rows = await asCurrentUser((tx) => allSources(tx, p, filter));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  return (
    <div className="space-y-6">
      <PageTitle title={t("sources.title")} lead={t("sources.lead")} />
      <Tabs items={FILTERS.map((f) => ({ href: `/${locale}/admin/sources?filter=${f}`, label: t(`sources.filter.${f}`), on: f === filter }))} />
      <DataTable empty={t("none")} head={[t("sources.source"), t("sources.route"), t("sources.verified"), t("status")]}
        rows={rows.map((s) => ({ key: s.id, cells: [
          <span key="s"><a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-gold-deep underline underline-offset-4" dir="auto">{s.title}</a><span className="block text-xs text-muted" dir="auto">{s.publisher}</span></span>,
          <a key="r" href={`/${locale}/admin/routes/${s.routeId}`} className="underline underline-offset-4">{region.of(s.iso) ?? s.iso} · <bdi>{s.routeName}</bdi></a>,
          s.verifiedAt ? formatDate(s.verifiedAt, locale, { dateStyle: "medium" }) : t("sources.never"),
          <Chip key="c" tone={s.status === "verified" ? "ok" : s.status === "unverified" ? "todo" : "warn"}>{t(`sources.state.${s.status}`)}</Chip>,
        ] }))} />
    </div>
  );
}
