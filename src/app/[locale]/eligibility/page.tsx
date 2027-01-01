import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { Select } from "@/components/admin/inputs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { LOCALES, type Locale } from "@/i18n/locales";
import { localisedMetadata } from "@/lib/seo";
import { asPublic } from "@/lib/server/db-context";
import { questionByKey } from "@/modules/eligibility/questions";
import { checkableCountries, questionsForCountry } from "@/modules/eligibility/service";
import { runCheckAction } from "./actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "eligibility" });
  return localisedMetadata(locale, "/eligibility", { title: t("title"), description: t("lead") });
}

export default async function EligibilityPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ country?: string; error?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("eligibility");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const isos = await asPublic(checkableCountries);
  const iso = sp.country && isos.includes(sp.country.toUpperCase()) ? sp.country.toUpperCase() : null;
  const keys = iso ? await asPublic((tx) => questionsForCountry(tx, iso)) : [];
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <Container className="max-w-3xl space-y-8 py-14">
        <Notice title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
        {sp.error && <p role="alert" className="border-s-2 border-danger bg-danger/5 p-3 text-sm text-danger">{t(`errors.${["rate_limited", "country_not_available"].includes(sp.error) ? sp.error : "generic"}`)}</p>}
        {isos.length === 0 ? (
          <p className="text-sm leading-7 text-muted">{t("noneYet")}</p>
        ) : (
          <form method="get" className="flex flex-wrap items-end gap-3">
            <Select label={t("country")} name="country" defaultValue={iso ?? ""}>
              <option value="" disabled>{t("choose")}</option>
              {isos.map((c) => <option key={c} value={c}>{names.of(c)}</option>)}
            </Select>
            <Button type="submit" variant="secondary">{t("next")}</Button>
          </form>
        )}
        {iso && (
          <form action={runCheckAction} className="space-y-5 border-t border-line pt-8">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="iso" value={iso} />
            <h2 className="text-xl font-semibold">{t("questionsFor", { country: names.of(iso) ?? iso })}</h2>
            <p className="text-sm text-muted">{t("skipHint")}</p>
            {keys.map((k) => {
              const q = questionByKey(k)!;
              if (q.type === "number") return <Field key={k} label={t(`q.${k}.label`)} hint={t(`q.${k}.hint`)} name={k} inputMode="numeric" dir="ltr" />;
              if (q.type === "boolean") return (
                <Select key={k} label={t(`q.${k}.label`)} name={k} defaultValue=""><option value="">{t("noAnswer")}</option><option value="yes">{t("yes")}</option><option value="no">{t("no")}</option></Select>
              );
              return (
                <Select key={k} label={t(`q.${k}.label`)} name={k} defaultValue=""><option value="">{t("noAnswer")}</option>{q.choices!.map((c) => <option key={c} value={c}>{t(`choices.${c}`)}</option>)}</Select>
              );
            })}
            <Button type="submit">{t("submit")}</Button>
          </form>
        )}
      </Container>
    </>
  );
}
