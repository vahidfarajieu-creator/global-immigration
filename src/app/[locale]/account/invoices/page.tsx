import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { amountDue, myInvoices } from "@/modules/payments/service";
import { payAction } from "../billing-actions";
import { BILLING_ERRORS } from "../billing-errors";

export default async function InvoicesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await requireUser(locale);
  const t = await getTranslations("billing");
  const list = await asCurrentUser((tx) => myInvoices(tx));
  const err = q.error && (BILLING_ERRORS as readonly string[]).includes(q.error) ? q.error : null;
  const payment = q.payment && ["succeeded", "failed", "cancelled", "pending"].includes(q.payment) ? q.payment : null;
  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("invoices.title")}</h1>
      {payment && (
        <p role="status" className={`border-s-2 p-3 text-sm ${payment === "succeeded" ? "border-success bg-success/5" : payment === "pending" ? "border-gold bg-gold/10" : "border-danger bg-danger/5 text-danger"}`}>
          {t(`payment.${payment}`)}{payment === "succeeded" && q.ref ? ` · ${t("payment.ref", { ref: q.ref.slice(0, 40) })}` : ""}
        </p>
      )}
      {err && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t(`errors.${err}`)}</p>}
      {list.length === 0 ? <p className="text-sm text-muted">{t("invoices.none")}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-start text-muted"><tr><th className="py-2 text-start">{t("invoices.number")}</th><th className="text-start">{t("invoices.date")}</th><th className="text-start">{t("invoices.total")}</th><th className="text-start">{t("invoices.due")}</th><th className="text-start">{t("invoices.status")}</th><th /></tr></thead>
            <tbody className="divide-y divide-line border-y border-line">
              {list.map((i) => {
                const due = amountDue(i);
                const payable = (i.status === "issued" || i.status === "partially_paid") && due > 0;
                return (
                  <tr key={i.id}>
                    <td className="py-3"><a href={`/${locale}/account/invoices/${i.id}`} className="font-mono text-gold-deep underline underline-offset-4" dir="ltr">{i.number}</a></td>
                    <td>{i.issuedAt ? formatDate(i.issuedAt, locale) : "—"}</td>
                    <td>{formatMoney(i.total, i.currency, locale)}</td>
                    <td>{formatMoney(due, i.currency, locale)}</td>
                    <td>{t(`status.${i.status}`)}</td>
                    <td className="text-end">
                      {payable && i.currency === "IRR" && (
                        <form action={payAction}>
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="invoiceId" value={i.id} />
                          <Button type="submit">{t("invoices.pay")}</Button>
                        </form>
                      )}
                      {payable && i.currency !== "IRR" && <span className="text-xs text-muted">{t("invoices.payOffline")}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs leading-6 text-muted">{t("invoices.note")}</p>
    </div>
  );
}
