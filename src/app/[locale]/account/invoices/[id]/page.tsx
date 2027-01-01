import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip } from "@/components/admin/ui";
import { brand } from "@/config/brand";
import { PrintButton } from "@/components/ui/print-button";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { invoiceDocument } from "@/modules/finance/service";
import { getSettings } from "@/modules/platform/settings";

/** One invoice with its payments, laid out for A4 printing. Row-level security decides who may open it. */
export default async function InvoicePage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireUser(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { inv, s } = await asCurrentUser(async (tx) => ({ inv: await invoiceDocument(tx, id), s: await getSettings(tx, ["public.contact_phone", "public.contact_email", "public.address_fa", "public.address_en", "public.licence_fa", "public.licence_en"]) }));
  if (!inv) notFound();
  const t = await getTranslations("billing");
  const to = await getTranslations("ops");
  const r = (k: string) => t(`receipt.${k}`);
  const m = (v: string | number) => formatMoney(v, inv.currency, locale);
  const l = locale === "en" ? "en" : "fa";
  const lines = [s[`public.licence_${l}`], s[`public.address_${l}`], s["public.contact_phone"], s["public.contact_email"]].filter(Boolean);
  const sums: [string, string, boolean][] = [[r("subtotal"), m(inv.subtotal), false], ...(Number(inv.taxTotal) > 0 ? [[r("tax"), m(inv.taxTotal), false] as [string, string, boolean]] : []), [r("total"), m(inv.total), true], [r("paid"), m(inv.amountPaid), false], [r("left"), m(Math.max(0, inv.status === "refunded" ? 0 : Number(inv.total) - Number(inv.amountPaid))), true]];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><a href={`/${locale}/account/invoices`} className="text-sm text-gold-deep underline underline-offset-4">{r("back")}</a><PrintButton label={r("print")} /></div>
      <article className="rounded-[var(--radius-md)] border border-line bg-paper p-6 shadow-sm md:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
          <div><p className="text-xl font-bold">{l === "fa" ? brand.nameFa : brand.name}</p>{lines.map((x) => <p key={x} className="mt-1 text-sm text-muted" dir="auto">{x}</p>)}</div>
          <div className="text-end"><h1 className="text-2xl font-bold">{inv.status === "paid" ? r("receiptTitle") : r("title")}</h1><p className="mt-1 font-mono text-sm" dir="ltr">{inv.number}</p><p className="mt-2"><Chip tone={inv.status === "paid" ? "ok" : "todo"}>{t(`status.${inv.status}`)}</Chip></p></div>
        </header>
        <dl className="grid gap-4 py-6 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">{r("billTo")}</dt><dd className="mt-1 font-semibold" dir="auto">{inv.billTo ?? "—"}</dd></div>
          <div><dt className="text-muted">{r("issued")}</dt><dd className="mt-1 font-semibold">{inv.issuedAt ? formatDate(inv.issuedAt, locale) : "—"}</dd></div>
          <div><dt className="text-muted">{r("due")}</dt><dd className="mt-1 font-semibold">{inv.dueAt ? formatDate(inv.dueAt, locale) : "—"}</dd></div>
        </dl>
        <table className="w-full text-sm">
          <thead className="bg-sky text-xs"><tr><th className="p-3 text-start">{r("item")}</th><th className="hidden p-3 text-start sm:table-cell">{r("qty")}</th><th className="hidden p-3 text-start sm:table-cell">{r("unit")}</th><th className="p-3 text-end">{r("sum")}</th></tr></thead>
          <tbody className="divide-y divide-line">{inv.items.map((i) => <tr key={i.id}><td className="p-3" dir="auto">{i.description}</td><td className="hidden p-3 sm:table-cell">{formatNumber(Number(i.quantity), locale)}</td><td className="hidden p-3 sm:table-cell">{m(i.unitAmount)}</td><td className="p-3 text-end">{m(i.amount)}</td></tr>)}</tbody>
        </table>
        <dl className="ms-auto mt-4 max-w-xs space-y-2 border-t border-line pt-4 text-sm">{sums.map(([k, v, strong]) => <div key={k} className={`flex justify-between gap-4 ${strong ? "font-bold" : ""}`}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {inv.payments.length > 0 && (
          <section className="mt-8 border-t border-line pt-6">
            <h2 className="font-bold">{r("payments")}</h2>
            <ul className="mt-3 divide-y divide-line text-sm">{inv.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2"><span>{p.at ? formatDate(p.at, locale, { dateStyle: "medium", timeStyle: "short" }) : ""} · {to.has(`money.provider.${p.provider}`) ? to(`money.provider.${p.provider}`) : p.provider}{p.reference && <> · <bdi dir="ltr" className="font-mono">{p.reference}</bdi></>}</span><strong>{formatMoney(p.amount, p.currency, locale)}</strong></li>)}</ul>
          </section>
        )}
      </article>
    </div>
  );
}
