import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { AUDIENCES, INTERVALS, latestRates, listCurrencies, listPlans, listServices } from "@/modules/finance/service";
import { isFinanceDesk, staffPage } from "../access";
import { addPlanAction, addRateAction, addServiceAction, setActiveAction } from "../ops-actions";

const area = "w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold";

export default async function PricesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "subscription:manage");
  const t = await getTranslations("ops");
  const { services, plans, rates, currencies } = await asCurrentUser(async (tx) => ({ services: await listServices(tx), plans: await listPlans(tx), rates: await latestRates(tx), currencies: await listCurrencies(tx) }));
  const back = "admin/prices";
  const name = (v: unknown) => { const m = (v ?? {}) as Record<string, string>; return m[locale] || m.fa || m.en || ""; };
  const toggle = (kind: string, id: string, active: boolean) => <form action={setActiveAction} className="flex justify-end"><Hidden locale={locale} back={back} kind={kind} id={id} active={active ? "0" : "1"} /><Button size="sm" variant="secondary">{active ? t("hide") : t("show")}</Button></form>;
  const state = (on: boolean) => <Chip tone={on ? "ok" : "info"}>{on ? t("prices.visible") : t("prices.hidden")}</Chip>;
  const money = <select name="currency" className={inputClass} defaultValue="IRR">{currencies.map((c) => <option key={c}>{c}</option>)}</select>;
  const two = "grid gap-4 md:grid-cols-2";
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={t("prices.title")} lead={t("prices.lead")} />
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("prices.services")}</h2>
        <DataTable empty={t("none")} head={[t("appointments.service"), t("status"), ""]} rows={services.map((s) => ({ key: s.id, cells: [<span key="n"><strong>{name(s.title)}</strong><span className="block text-xs text-muted" dir="ltr">{s.slug}</span></span>, state(s.isActive), toggle("service", s.id, s.isActive)] }))} />
        <Section title={t("prices.addService")}>
          <form action={addServiceAction} className={two}>
            <Hidden locale={locale} back={back} />
            <Labeled label={t("nameFa")}><input name="titleFa" required minLength={2} maxLength={200} dir="rtl" className={inputClass} /></Labeled>
            <Labeled label={t("nameEn")}><input name="titleEn" maxLength={200} dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("prices.descFa")}><textarea name="descriptionFa" rows={3} maxLength={1000} dir="rtl" className={area} /></Labeled>
            <Labeled label={t("prices.descEn")}><textarea name="descriptionEn" rows={3} maxLength={1000} dir="ltr" className={area} /></Labeled>
            <Labeled label={t("prices.slug")}><input name="slug" required pattern="[a-z0-9\-]{3,160}" dir="ltr" className={inputClass} /></Labeled>
            <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="regulated" /> {t("prices.regulated")}</label>
            <div><Button>{t("add")}</Button></div>
          </form>
        </Section>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("prices.plans")}</h2>
        <DataTable empty={t("none")} head={[t("subs.plan"), t("prices.for"), t("amount"), t("status"), ""]} rows={plans.map((x) => ({ key: x.id, cells: [<strong key="n">{name(x.name)}</strong>, t(`prices.audience.${x.audience as "client"}`), `${formatMoney(x.amount, x.currency, locale)} · ${t(`prices.intervals.${x.interval}`)}`, state(x.isActive), toggle("plan", x.id, x.isActive)] }))} />
        <Section title={t("prices.addPlan")}>
          <form action={addPlanAction} className={two}>
            <Hidden locale={locale} back={back} />
            <Labeled label={t("nameFa")}><input name="nameFa" required minLength={2} maxLength={200} dir="rtl" className={inputClass} /></Labeled>
            <Labeled label={t("nameEn")}><input name="nameEn" maxLength={200} dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("prices.for")}><select name="audience" className={inputClass}>{AUDIENCES.map((a) => <option key={a} value={a}>{t(`prices.audience.${a}`)}</option>)}</select></Labeled>
            <Labeled label={t("prices.interval")}><select name="interval" className={inputClass}>{INTERVALS.map((a) => <option key={a} value={a}>{t(`prices.intervals.${a}`)}</option>)}</select></Labeled>
            <Labeled label={t("amount")}><input name="amount" required inputMode="decimal" dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("currency")}>{money}</Labeled>
            <Labeled label={t("prices.featuresFa")}><textarea name="featuresFa" rows={4} dir="rtl" className={area} /></Labeled>
            <Labeled label={t("prices.featuresEn")}><textarea name="featuresEn" rows={4} dir="ltr" className={area} /></Labeled>
            <Labeled label={t("prices.service")}><select name="serviceId" className={inputClass}><option value="">—</option>{services.filter((s) => s.isActive).map((s) => <option key={s.id} value={s.id}>{name(s.title)}</option>)}</select></Labeled>
            <div className="self-end"><Button>{t("add")}</Button></div>
          </form>
        </Section>
      </section>
      {isFinanceDesk(p.roles) && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">{t("prices.rates")}</h2>
          <p className="text-sm text-muted">{t("prices.ratesLead")}</p>
          <DataTable empty={t("none")} head={[t("currency"), t("prices.rate"), t("prices.source"), t("date")]} rows={rates.map((r) => ({ key: `${r.base}${r.quote}`, cells: [<bdi key="c" dir="ltr">{r.base} → {r.quote}</bdi>, formatNumber(Number(r.rate), locale, { maximumFractionDigits: 6 }), r.source, formatDate(r.effectiveAt, locale, { dateStyle: "medium", timeStyle: "short" })] }))} />
          <form action={addRateAction} className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <Hidden locale={locale} back={back} />
            <Labeled label={t("prices.base")}><select name="base" defaultValue="EUR" className={inputClass}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Labeled>
            <Labeled label={t("prices.quote")}><select name="quote" defaultValue="IRR" className={inputClass}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Labeled>
            <Labeled label={t("prices.rate")}><input name="rate" required inputMode="decimal" dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={t("prices.source")}><input name="source" required minLength={2} maxLength={300} className={inputClass} /></Labeled>
            <Button>{t("prices.addRate")}</Button>
          </form>
        </section>
      )}
    </div>
  );
}
