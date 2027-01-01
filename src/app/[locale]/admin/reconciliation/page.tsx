import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataTable, Hidden, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { openGatewayPayments, unbilledAppointments, unreconciled } from "@/modules/finance/service";
import { financePage } from "../access";
import { billAppointmentAction, markReconciledAction, reconcileAction } from "../ops-actions";

export default async function ReconciliationPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await financePage(locale);
  const t = await getTranslations("ops");
  const { stuck, open, unbilled } = await asCurrentUser(async (tx) => ({ stuck: await openGatewayPayments(tx), open: await unreconciled(tx), unbilled: await unbilledAppointments(tx, p) }));
  const back = "admin/reconciliation";
  const provider = (k: string) => (t.has(`money.provider.${k}`) ? t(`money.provider.${k}`) : k);
  const when = (d: Date | null) => (d ? formatDate(d, locale, { dateStyle: "medium", timeStyle: "short" }) : "—");
  const title = (v: unknown) => { const m = (v ?? {}) as Record<string, string>; return m[locale] || m.fa || ""; };
  return (
    <div className="space-y-10">
      <OpsFlash q={q} />
      <PageTitle title={t("recon.title")} lead={t("recon.lead")} />
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{t("recon.stuck")}</h2>{stuck.length > 0 && <form action={reconcileAction}><Hidden locale={locale} back={back} /><Button size="sm">{t("recon.ask")}</Button></form>}</div>
        <p className="text-sm text-muted">{t("recon.stuckLead")}</p>
        <DataTable empty={t("none")} head={[t("invoice"), t("amount"), t("action"), t("date")]} rows={stuck.map((x) => ({ key: x.id, cells: [<span key="n" className="font-mono" dir="ltr">{x.invoiceNumber}</span>, formatMoney(x.amount, x.currency, locale), provider(x.provider), when(x.createdAt)] }))} />
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("recon.toMatch")}</h2>
        <DataTable empty={t("none")} head={[t("invoice"), t("amount"), t("reference"), t("date"), ""]} rows={open.map((x) => ({ key: x.id, cells: [
          <span key="n" className="font-mono" dir="ltr">{x.invoiceNumber}</span>, formatMoney(x.amount, x.currency, locale), <span key="r">{provider(x.provider)}<span className="block font-mono text-xs" dir="ltr">{x.reference ?? x.offlineReference ?? "—"}</span></span>, when(x.verifiedAt),
          <form key="a" action={markReconciledAction} className="flex justify-end"><Hidden locale={locale} back={back} id={x.id} /><Button size="sm" variant="secondary">{t("recon.matched")}</Button></form>,
        ] }))} />
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("recon.unbilled")}</h2>
        <p className="text-sm text-muted">{t("recon.unbilledLead")}</p>
        <DataTable empty={t("none")} head={[t("appointments.client"), t("appointments.professional"), t("appointments.service"), t("amount"), t("appointments.when"), ""]} rows={unbilled.map((x) => ({ key: x.id, cells: [
          <bdi key="c" dir="ltr">{x.clientEmail ?? "—"}</bdi>, x.professionalName ?? "—", title(x.title), formatMoney(x.price!, x.currency!, locale), when(x.startsAt),
          <form key="a" action={billAppointmentAction} className="flex justify-end"><Hidden locale={locale} back={back} id={x.id} /><Button size="sm">{t("recon.bill")}</Button></form>,
        ] }))} />
      </section>
    </div>
  );
}
