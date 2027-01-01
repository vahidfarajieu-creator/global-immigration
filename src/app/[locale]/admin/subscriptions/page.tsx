import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { listPlans, listSubscriptions, subscribers } from "@/modules/finance/service";
import { staffPage } from "../access";
import { cancelSubscriptionAction, startSubscriptionAction } from "../ops-actions";

const OPEN = ["active", "past_due", "trialing"];
export default async function SubscriptionsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "subscription:manage");
  const t = await getTranslations("ops");
  const { list, plans, who } = await asCurrentUser(async (tx) => ({ list: await listSubscriptions(tx), plans: (await listPlans(tx)).filter((x) => x.isActive && x.interval !== "one_time" && x.audience !== "client"), who: await subscribers(tx) }));
  const name = (v: unknown) => { const m = (v ?? {}) as Record<string, string>; return m[locale] || m.fa || m.en || ""; };
  const back = "admin/subscriptions";
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={t("subs.title")} lead={t("subs.lead")} />
      <DataTable empty={t("none")} head={[t("subs.who"), t("subs.plan"), t("subs.until"), t("status"), ""]}
        rows={list.map((s) => ({ key: s.id, cells: [
          s.orgName ?? s.professionalName ?? "—", <span key="p">{name(s.planName)}<span className="block text-xs text-muted">{formatMoney(s.amount, s.currency, locale)} · {t(`prices.intervals.${s.interval}`)}</span></span>,
          formatDate(s.end, locale, { dateStyle: "medium" }), <span key="s"><Chip tone={s.status === "active" ? "ok" : s.status === "past_due" ? "warn" : "info"}>{t(`subs.state.${s.status}`)}</Chip>{s.stopping && OPEN.includes(s.status) && <span className="mt-1 block text-xs text-muted">{t("subs.stopping")}</span>}</span>,
          OPEN.includes(s.status) ? <form key="a" action={cancelSubscriptionAction} className="flex flex-wrap justify-end gap-2"><Hidden locale={locale} back={back} id={s.id} />{!s.stopping && <Button size="sm" variant="secondary" name="when" value="end">{t("subs.cancelEnd")}</Button>}<Button size="sm" variant="secondary" name="when" value="now">{t("subs.cancelNow")}</Button></form> : null,
        ] }))} />
      <Section title={t("subs.new")}>
        {plans.length === 0 ? <p className="text-sm text-muted">{t("subs.noPlans")} <a href={`/${locale}/admin/prices`} className="text-gold-deep underline">{t("nav.prices")}</a></p> : (
          <form action={startSubscriptionAction} className="grid gap-4 md:grid-cols-3 md:items-end">
            <Hidden locale={locale} back={back} />
            <Labeled label={t("subs.who")}><select name="subscriber" required defaultValue="" className={inputClass}><option value="">{t("choose")}</option>
              <optgroup label={t("prices.audience.employer")}>{who.orgs.map((o) => <option key={o.id} value={`org:${o.id}`}>{o.name}</option>)}</optgroup>
              <optgroup label={t("prices.audience.professional")}>{who.pros.map((o) => <option key={o.id} value={`pro:${o.id}`}>{o.name ?? o.slug}</option>)}</optgroup></select></Labeled>
            <Labeled label={t("subs.plan")}><select name="planId" required defaultValue="" className={inputClass}><option value="">{t("choose")}</option>{plans.map((x) => <option key={x.id} value={x.id}>{`${name(x.name)} · ${t(`prices.audience.${x.audience as "client"}`)} · ${t(`prices.intervals.${x.interval}`)}`}</option>)}</select></Labeled>
            <Button>{t("subs.start")}</Button>
          </form>
        )}
      </Section>
    </div>
  );
}
