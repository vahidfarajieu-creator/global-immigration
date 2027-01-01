import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { Select } from "@/components/admin/inputs";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Flag } from "@/components/ui/flag";
import { EmptyState, Notice } from "@/components/ui/notice";
import { formatNumber } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { countryOptions } from "@/lib/geo/countries";
import { localisedMetadata } from "@/lib/seo";
import { asPublic } from "@/lib/server/db-context";
import { questionByKey } from "@/modules/eligibility/questions";
import { checkableCountries, questionsForCountry } from "@/modules/eligibility/service";
import { runCheckAction } from "./actions";

export const dynamic = "force-dynamic";
const stepNo = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-base font-bold text-ink";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "eligibility" });
  return localisedMetadata(locale, "/eligibility", { title: t("title"), description: t("lead") });
}

export default async function EligibilityPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ country?: string; error?: string; org?: string; who?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("eligibility");
  const th = await getTranslations("home");
  const n = (x: number) => formatNumber(x, locale);
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const isos = await asPublic(checkableCountries);
  // An HR team starts a check from its employer page; the server verifies the membership when it is sent.
  const org = sp.org && /^[0-9a-f-]{36}$/i.test(sp.org) ? sp.org : null;
  const who = org ? (sp.who ?? "").slice(0, 120) : "";
  const keep = org ? `&org=${org}&who=${encodeURIComponent(who)}` : "";
  const iso = sp.country && isos.includes(sp.country.toUpperCase()) ? sp.country.toUpperCase() : null;
  const keys = iso ? await asPublic((tx) => questionsForCountry(tx, iso)) : [];
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <Container className="max-w-3xl space-y-8 py-14">
        {sp.error && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t(`errors.${["rate_limited", "country_not_available"].includes(sp.error) ? sp.error : "generic"}`)}</p>}
        {isos.length === 0 ? (
          <EmptyState icon="check" title={t("noneYetTitle")} action={<><ButtonLink variant="onDark" href={`/${locale}/professionals`}>{th("ctaBandButton")}</ButtonLink><ButtonLink variant="secondary" href={`/${locale}/countries`}>{th("ctaCountries")}</ButtonLink></>}>{t("noneYet")}</EmptyState>
        ) : (
          <section aria-labelledby="pick-country">
            <h2 id="pick-country" className="flex items-center gap-3 text-xl font-bold"><span className={stepNo}>{n(1)}</span>{t("country")}</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {isos.map((c) => (
                <li key={c}>
                  <a href={`/${locale}/eligibility?country=${c}${keep}#questions`} aria-current={c === iso ? "true" : undefined}
                     className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-paper p-4 font-semibold shadow-sm transition hover:border-gold aria-[current=true]:border-gold aria-[current=true]:bg-[#fdf9ef]"><Flag iso={c} className="h-7 w-9" />{names.of(c)}</a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {iso && (
          <form id="questions" action={runCheckAction} className="scroll-mt-24 space-y-6 rounded-[24px] border border-line bg-paper p-6 shadow-sm md:p-8">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="iso" value={iso} />
            {org && <><input type="hidden" name="org" value={org} /><input type="hidden" name="who" value={who} /></>}
            <h2 className="flex items-center gap-3 text-xl font-bold"><span className={stepNo}>{n(2)}</span>{t("questionsFor", { country: names.of(iso) ?? iso })}</h2>
            <p className="text-sm text-muted">{t("skipHint")}</p>
            {keys.map((k) => {
              const q = questionByKey(k)!;
              if (q.type === "number") return <Field key={k} label={t(`q.${k}.label`)} hint={t(`q.${k}.hint`)} name={k} inputMode="numeric" dir="ltr" />;
              if (q.type === "boolean") return (
                <Select key={k} label={t(`q.${k}.label`)} name={k} defaultValue=""><option value="">{t("noAnswer")}</option><option value="yes">{t("yes")}</option><option value="no">{t("no")}</option></Select>
              );
              return (
                <Select key={k} label={t(`q.${k}.label`)} name={k} defaultValue=""><option value="">{t("noAnswer")}</option>{q.countries ? countryOptions(LOCALES[locale].intl).map((c) => <option key={c.code} value={c.code}>{c.name}</option>) : q.choices!.map((c) => <option key={c} value={c}>{t(`choices.${c}`)}</option>)}</Select>
              );
            })}
            <Button type="submit" variant="onDark" size="lg" className="w-full">{t("submit")}</Button>
          </form>
        )}
        <Notice title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
      </Container>
    </>
  );
}
