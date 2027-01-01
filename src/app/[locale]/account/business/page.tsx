import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { ConversationList } from "@/components/messages/conversation-list";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { myAppointments } from "@/modules/appointments/service";
import { listCases } from "@/modules/cases/service";
import { DURATIONS, listCommissions, listCurrencies, listSubscriptions, professionalInvoices, servicesOf } from "@/modules/finance/service";
import { listConversations } from "@/modules/messaging/service";
import { myProfessionalId } from "@/modules/professionals/service";
import { addServiceAction, serviceActiveAction } from "../work-actions";

export default async function BusinessPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("biz");
  const to = await getTranslations("ops");
  const tb = await getTranslations("billing");
  if (!p.roles.includes("immigration_professional")) redirect(`/${locale}/account/professional`);
  const d = await asCurrentUser(async (tx) => {
    const id = await myProfessionalId(tx, p.userId);
    if (!id) return null;
    return { services: await servicesOf(tx, id, false), enquiries: await listConversations(tx, p.userId, { kind: "enquiry" }), invoices: await professionalInvoices(tx, id), commissions: await listCommissions(tx, id), subs: await listSubscriptions(tx, { professionalId: id }), appts: (await myAppointments(tx)).filter((a) => a.asProfessional), cases: await listCases(tx, { mine: p.userId }), currencies: await listCurrencies(tx) };
  });
  if (!d) return <Notice title={t("title")}>{t("notYet")}</Notice>;
  const now = new Date();
  const back = "account/business";
  const name = (v: unknown) => { const m = (v ?? {}) as Record<string, string>; return m[locale] || m.fa || m.en || ""; };
  const figures: [string, number][] = [["cases", d.cases.length], ["appointments", d.appts.filter((a) => a.startsAt > now && (a.status === "confirmed" || a.status === "requested")).length], ["enquiries", d.enquiries.filter((e) => e.unread > 0).length], ["done", d.appts.filter((a) => a.status === "completed").length]];
  return (
    <div className="space-y-10">
      <OpsFlash q={q} />
      <PageTitle title={t("title")} lead={t("lead")} />
      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">{figures.map(([k, n]) => <li key={k} className="rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm"><p className="text-2xl font-bold">{formatNumber(n, locale)}</p><p className="text-sm text-muted">{t(`figures.${k}`)}</p></li>)}</ul>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("services")}</h2><p className="text-sm text-muted">{t("servicesLead")}</p>
        <DataTable empty={t("none")} head={[to("appointments.service"), t("duration"), t("price"), to("status"), ""]} rows={d.services.map((s) => ({ key: s.id, cells: [<strong key="n">{name(s.title)}</strong>, tb("minutes", { n: formatNumber(s.durationMinutes ?? 30, locale) }), s.price && s.currency ? formatMoney(s.price, s.currency, locale) : tb("free"), <Chip key="c" tone={s.isActive ? "ok" : "info"}>{s.isActive ? to("prices.visible") : to("prices.hidden")}</Chip>, <form key="a" action={serviceActiveAction} className="flex justify-end"><Hidden locale={locale} back={back} id={s.id} active={s.isActive ? "0" : "1"} /><Button size="sm" variant="secondary">{s.isActive ? t("hide") : t("show")}</Button></form>] }))} />
        <Section title={t("addService")}>
          <form action={addServiceAction} className="grid gap-4 md:grid-cols-2">
            <Hidden locale={locale} back={back} />
            <Labeled label={t("titleFa")}><input name="titleFa" required minLength={2} maxLength={200} dir="rtl" className={inputClass} /></Labeled>
            <Labeled label={t("titleEn")}><input name="titleEn" maxLength={200} dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("price")}><input name="price" inputMode="decimal" dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("currency")}><select name="currency" defaultValue="IRR" className={inputClass}>{d.currencies.map((c) => <option key={c}>{c}</option>)}</select></Labeled>
            <Labeled label={t("duration")}><select name="duration" className={inputClass}>{DURATIONS.map((n) => <option key={n} value={n}>{tb("minutes", { n: formatNumber(n, locale) })}</option>)}</select></Labeled>
            <div className="self-end"><Button>{t("addService")}</Button></div>
          </form>
        </Section>
      </section>
      <section className="space-y-4"><h2 className="text-xl font-bold">{t("enquiries")}</h2>{d.enquiries.length ? <ConversationList rows={d.enquiries} locale={locale} base="/account/messages" /> : <p className="text-sm text-muted">{t("none")}</p>}</section>
      <section className="space-y-4"><h2 className="text-xl font-bold">{t("invoices")}</h2>
        <DataTable empty={t("none")} head={[to("invoice"), to("date"), to("amount"), to("status")]} rows={d.invoices.map((i) => ({ key: i.id, cells: [<a key="n" href={`/${locale}/account/invoices/${i.id}`} className="font-mono text-gold-deep underline" dir="ltr">{i.number}</a>, i.issuedAt ? formatDate(i.issuedAt, locale, { dateStyle: "medium" }) : "—", formatMoney(i.total, i.currency, locale), <Chip key="s" tone={i.status === "paid" ? "ok" : "todo"}>{tb(`status.${i.status}`)}</Chip>] }))} />
      </section>
      <section className="space-y-4"><h2 className="text-xl font-bold">{t("commissions")}</h2>
        <DataTable empty={t("none")} head={[to("invoice"), to("commissions.rate"), to("amount"), to("status")]} rows={d.commissions.map((c) => ({ key: c.id, cells: [<span key="n" className="font-mono" dir="ltr">{c.invoiceNumber}</span>, formatNumber(Number(c.rate), locale, { style: "percent", maximumFractionDigits: 2 }), formatMoney(c.amount, c.currency, locale), to(`commissions.state.${c.status as "accrued"}`)] }))} />
      </section>
      <section className="space-y-4"><h2 className="text-xl font-bold">{t("subscription")}</h2>
        {d.subs.length === 0 ? <p className="text-sm text-muted">{t("noSub")}</p> : <DataTable empty="" head={[to("subs.plan"), to("subs.until"), to("status")]} rows={d.subs.map((s) => ({ key: s.id, cells: [`${name(s.planName)} · ${formatMoney(s.amount, s.currency, locale)}`, formatDate(s.end, locale, { dateStyle: "medium" }), to(`subs.state.${s.status}`)] }))} />}
      </section>
    </div>
  );
}
