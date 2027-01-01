import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataTable, inputClass, Labeled, PageTitle } from "@/components/admin/ui";
import { Button, buttonClass } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { auditTrail, verifyAuditChain } from "@/modules/platform/monitoring";
import { staffPage } from "../access";

type Q = { q?: string; actor?: string; from?: string; to?: string; before?: string; verify?: string };

export default async function AuditPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Q> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "audit:read");
  const t = await getTranslations("ops");
  const before = sp.before && /^\d{1,15}$/.test(sp.before) ? Number(sp.before) : undefined;
  const { rows, chain } = await asCurrentUser(async (tx) => ({ rows: await auditTrail(tx, p, { ...sp, before }), chain: sp.verify ? await verifyAuditChain(tx, p) : null }));
  const keep = (extra: Record<string, string>) => `/${locale}/admin/audit?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([k, v]) => v && k !== "before" && k !== "verify")) as Record<string, string>, ...extra })}`;
  const json = (v: unknown) => (v && Object.keys(v as object).length ? JSON.stringify(v, null, 1) : null);
  return (
    <div className="space-y-6">
      <PageTitle title={t("audit.title")} lead={t("audit.lead")}><a href={keep({ verify: "1" })} className={buttonClass("secondary", "sm")}>{t("audit.verify")}</a></PageTitle>
      {chain && <p role="status" className={`rounded-[var(--radius-sm)] border p-4 text-sm ${chain.brokenSeq === null ? "border-success/30 bg-success/5 text-success" : "border-danger/30 bg-danger/5 font-semibold text-danger"}`}>{chain.brokenSeq === null ? t("audit.intact", { n: formatNumber(chain.checked, locale) }) : t("audit.broken", { seq: formatNumber(chain.brokenSeq, locale) })}</p>}
      <form method="get" className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Labeled label={t("audit.searchHint")}><input name="q" defaultValue={sp.q} dir="ltr" className={inputClass} /></Labeled>
        <Labeled label={t("audit.actor")}><input name="actor" defaultValue={sp.actor} dir="ltr" className={inputClass} /></Labeled>
        <Labeled label={t("from")}><input type="date" name="from" defaultValue={sp.from} dir="ltr" className={inputClass} /></Labeled>
        <Labeled label={t("to")}><input type="date" name="to" defaultValue={sp.to} dir="ltr" className={inputClass} /></Labeled>
        <Button>{t("search")}</Button>
      </form>
      <DataTable empty={t("none")} head={["#", t("date"), t("person"), t("action"), t("audit.details")]}
        rows={rows.map((r) => {
          const b = json(r.before), a = json(r.after);
          return { key: String(r.seq), cells: [
            <span key="n" className="font-mono text-xs">{r.seq}</span>, formatDate(r.createdAt, locale, { dateStyle: "medium", timeStyle: "short" }),
            <span key="p"><bdi dir="ltr">{r.email ?? t("audit.system")}</bdi>{r.ip && <span className="block font-mono text-xs text-muted" dir="ltr">{r.ip}</span>}</span>,
            <span key="a" dir="ltr" className="font-mono text-xs">{r.action}<span className="block text-muted">{r.entityType}</span></span>,
            a || b || r.entityId ? <details key="d"><summary className="cursor-pointer text-gold-deep underline underline-offset-4">{t("view")}</summary><div dir="ltr" className="mt-2 max-w-md space-y-2 text-start font-mono text-xs">{r.entityId && <p className="break-all text-muted">{r.entityId}</p>}{b && <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-sky p-2"><span className="block font-sans text-muted">{t("audit.before")}</span>{b}</pre>}{a && <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-sky p-2"><span className="block font-sans text-muted">{t("audit.after")}</span>{a}</pre>}</div></details> : "—",
          ] };
        })} />
      {rows.length === 100 && <a href={keep({ before: String(rows.at(-1)!.seq) })} className={buttonClass("secondary")}>{t("audit.older")}</a>}
    </div>
  );
}
