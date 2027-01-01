import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle, type ChipTone } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { listRefunds, refundablePayments } from "@/modules/finance/service";
import { financePage } from "../access";
import { completeRefundAction, decideRefundAction, requestRefundAction } from "../ops-actions";

const TONE: Record<string, ChipTone> = { requested: "todo", approved: "info", processing: "info", succeeded: "ok", failed: "warn", rejected: "warn" };

export default async function RefundsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await financePage(locale);
  const t = await getTranslations("ops");
  const { list, payments } = await asCurrentUser(async (tx) => ({ list: await listRefunds(tx, p), payments: await refundablePayments(tx, p) }));
  const mayAsk = can(p.roles, "payment:refund:request");
  const mayDecide = can(p.roles, "payment:refund:approve");
  const back = "admin/refunds";
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={t("refunds.title")} lead={t("refunds.lead")} />
      <DataTable empty={t("none")} head={[t("invoice"), t("amount"), t("reason"), t("person"), t("status"), ""]}
        rows={list.map((r) => ({ key: r.id, cells: [
          <span key="n"><span className="font-mono" dir="ltr">{r.invoiceNumber}</span><span className="block text-xs text-muted">{formatDate(r.createdAt, locale, { dateStyle: "medium" })}</span></span>,
          formatMoney(r.amount, r.currency, locale), r.reason,
          <span key="p" className="text-xs leading-6"><bdi className="block">{t("refunds.by", { name: r.requester })}</bdi>{r.approver && <bdi className="block">{t("refunds.decidedBy", { name: r.approver })}</bdi>}</span>,
          <span key="s"><Chip tone={TONE[r.status]}>{t(`refunds.state.${r.status}`)}</Chip>{r.reference && <span className="mt-1 block font-mono text-xs" dir="ltr">{r.reference}</span>}</span>,
          <div key="a" className="flex flex-wrap justify-end gap-2">
            {r.status === "requested" && (mayDecide && r.requestedBy !== p.userId ? (
              <form action={decideRefundAction} className="flex gap-2"><Hidden locale={locale} back={back} id={r.id} /><Button size="sm" name="decision" value="approve">{t("refunds.approve")}</Button><Button size="sm" variant="secondary" name="decision" value="reject">{t("refunds.reject")}</Button></form>
            ) : <span className="text-xs text-muted">{t("refunds.waiting")}</span>)}
            {(r.status === "approved" || r.status === "processing") && (
              <form action={completeRefundAction} className="flex flex-wrap justify-end gap-2"><Hidden locale={locale} back={back} id={r.id} /><input name="reference" required minLength={3} maxLength={190} dir="ltr" aria-label={t("reference")} placeholder={t("reference")} className={`${inputClass} !h-9 !w-40`} /><Button size="sm">{t("refunds.complete")}</Button></form>
            )}
          </div>,
        ] }))} />
      {mayAsk && (
        <Section title={t("refunds.new")}>
          {payments.length === 0 ? <p className="text-sm text-muted">{t("refunds.noPayments")}</p> : (
            <form action={requestRefundAction} className="grid gap-4 md:grid-cols-2">
              <Hidden locale={locale} back={back} />
              <Labeled label={t("refunds.payment")} className="md:col-span-2"><select name="paymentId" required defaultValue="" className={inputClass}><option value="">{t("choose")}</option>{payments.map((x) => <option key={x.id} value={x.id}>{`${x.invoiceNumber} · ${formatMoney(x.amount, x.currency, locale)} · ${x.billTo ?? ""}`}</option>)}</select></Labeled>
              <Labeled label={t("amount")}><input name="amount" required inputMode="decimal" dir="ltr" className={inputClass} /></Labeled>
              <Labeled label={t("reason")}><input name="reason" required minLength={5} maxLength={1000} className={inputClass} /></Labeled>
              <div><Button>{t("refunds.submit")}</Button></div>
            </form>
          )}
        </Section>
      )}
    </div>
  );
}
