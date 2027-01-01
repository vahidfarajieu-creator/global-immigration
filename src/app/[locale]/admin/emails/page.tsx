import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip, DataTable, PageTitle, Tabs } from "@/components/admin/ui";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { emailLog } from "@/modules/platform/monitoring";
import { staffPage } from "../access";

export default async function EmailsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const failed = (await searchParams).status === "failed";
  setRequestLocale(locale);
  const p = await staffPage(locale, "notification:manage");
  const t = await getTranslations("ops");
  const rows = await asCurrentUser((tx) => emailLog(tx, p, failed ? "failed" : undefined));
  const base = `/${locale}/admin/emails`;
  return (
    <div className="space-y-6">
      <PageTitle title={t("emails.title")} lead={t("emails.lead")} />
      {!process.env.SMTP_URL && <Notice tone="warning" title={t("emails.title")}>{t("emails.off")}</Notice>}
      <Tabs items={[{ href: base, label: t("all"), on: !failed }, { href: `${base}?status=failed`, label: t("emails.failed"), on: failed }]} />
      <DataTable empty={t("none")} head={[t("emails.to"), t("emails.template"), t("date"), t("status")]} rows={rows.map((r) => ({ key: r.id, cells: [
        <bdi key="t" dir="ltr">{r.to}</bdi>, <span key="k" dir="ltr" className="font-mono text-xs">{r.template}</span>, formatDate(r.createdAt, locale, { dateStyle: "medium", timeStyle: "short" }),
        <span key="s"><Chip tone={r.status === "sent" || r.status === "delivered" ? "ok" : r.status === "queued" ? "todo" : "warn"}>{t(`emails.state.${r.status}`)}</Chip>{r.error && <span className="mt-1 block break-all text-xs text-danger" dir="ltr">{r.error}</span>}</span>,
      ] }))} />
    </div>
  );
}
