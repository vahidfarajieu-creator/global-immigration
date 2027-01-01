import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { amountDue, listAllInvoices } from "@/modules/payments/service";
import { createInvoiceAction, offlinePaymentAction } from "../finance-actions";

const CURRENCIES = ["IRR", "EUR", "USD", "CAD", "GBP", "AUD", "AED"];
const input = "rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2 text-sm";
const ERR = ["invalid_input", "not_found", "not_payable", "forbidden"];

export default async function AdminInvoicesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await currentPrincipal();
  if (!p || !(can(p.roles, "invoice:manage") || p.roles.includes("super_admin") || p.roles.includes("platform_admin"))) redirect(`/${locale}/forbidden`);
  const t = await getTranslations("billing");
  const list = await asCurrentUser((tx) => listAllInvoices(tx, p));
  return (
    <div className="space-y-10">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("desk.title")}</h1>
      {q.ok && <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-3 text-sm">{t("desk.saved")}</p>}
      {q.error && ERR.includes(q.error) && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t(`desk.errors.${q.error}`)}</p>}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("desk.new")}</h2>
        <form action={createInvoiceAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="locale" value={locale} />
          <label className="grid gap-1 text-sm">{t("desk.email")}<input name="email" type="email" required dir="ltr" className={input} /></label>
          <label className="grid gap-1 text-sm">{t("desk.description")}<input name="description" required minLength={2} className={input} /></label>
          <label className="grid gap-1 text-sm">{t("desk.amount")}<input name="amount" inputMode="decimal" required dir="ltr" className={input} /></label>
          <label className="grid gap-1 text-sm">{t("desk.currency")}<select name="currency" className={input}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="issue" defaultChecked /> {t("desk.issueNow")}</label>
          <Button type="submit">{t("desk.create")}</Button>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("desk.all")}</h2>
        {list.length === 0 ? <p className="text-sm text-muted">{t("invoices.none")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-muted"><tr><th className="py-2 text-start">{t("invoices.number")}</th><th className="text-start">{t("desk.billTo")}</th><th className="text-start">{t("invoices.total")}</th><th className="text-start">{t("invoices.due")}</th><th className="text-start">{t("invoices.status")}</th><th className="text-start">{t("invoices.date")}</th><th /></tr></thead>
              <tbody className="divide-y divide-line border-y border-line">
                {list.map((i) => {
                  const due = amountDue(i);
                  return (
                    <tr key={i.id} className="align-top">
                      <td className="py-3"><a href={`/${locale}/account/invoices/${i.id}`} className="font-mono text-gold-deep underline underline-offset-4" dir="ltr">{i.number}</a></td>
                      <td dir="auto">{i.orgName ?? i.clientEmail ?? "—"}</td>
                      <td>{formatMoney(i.total, i.currency, locale)}</td>
                      <td>{formatMoney(Number(i.total) - Number(i.amountPaid), i.currency, locale)}</td>
                      <td>{t(`status.${i.status}`)}</td>
                      <td>{formatDate(i.issuedAt ?? i.createdAt, locale)}</td>
                      <td>
                        {(i.status === "issued" || i.status === "partially_paid") && due > 0 && (
                          <form action={offlinePaymentAction} className="flex flex-wrap gap-2">
                            <input type="hidden" name="locale" value={locale} /><input type="hidden" name="invoiceId" value={i.id} />
                            <input name="amount" required inputMode="decimal" dir="ltr" placeholder={t("desk.amount")} className={`${input} w-32`} />
                            <input name="reference" placeholder={t("desk.reference")} className={`${input} w-40`} />
                            <Button type="submit" variant="secondary">{t("desk.record")}</Button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
