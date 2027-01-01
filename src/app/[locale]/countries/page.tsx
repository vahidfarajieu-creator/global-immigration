import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Flag } from "@/components/ui/flag";
import { CountryThumb } from "@/components/content/country-photo";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { listCountries } from "@/modules/intelligence/countries";
import { localisedMetadata } from "@/lib/seo";
import { LOCALES, type Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "countries" });
  return localisedMetadata(locale, "/countries", { title: t("title"), description: t("lead") });
}

export default async function CountriesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("countries");
  const tv = await getTranslations("verification");
  const tr = await getTranslations("regions");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const rows = await asPublic(listCountries);
  const regions = [...new Set(rows.map((r) => r.region))];
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <Container className="space-y-12 py-12 md:py-16">
        {regions.map((region) => (
          <section key={region} aria-labelledby={`r-${region}`}>
            <h2 id={`r-${region}`} className="flex items-center gap-4 text-xl font-bold">{tr(region)}<span aria-hidden="true" className="h-px flex-1 bg-line" /></h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
              {rows.filter((r) => r.region === region).map((c) => (
                <li key={c.isoCode}>
                  <a href={`/${locale}/countries/${c.isoCode.toLowerCase()}`} className="flex h-full flex-col items-start gap-3 overflow-hidden rounded-[var(--radius-md)] border border-line bg-paper p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-gold hover:shadow-md md:p-5">
                    <CountryThumb iso={c.isoCode} className="-mx-4 -mt-4 !w-[calc(100%+2rem)] max-w-none md:-mx-5 md:-mt-5 md:!w-[calc(100%+2.5rem)]" />
                    <Flag iso={c.isoCode} className="h-8 w-11" />
                    <span className="font-bold md:text-lg">{names.of(c.isoCode)}</span>
                    <VerificationBadge className="mt-auto" state={c.verificationStatus} label={tv(c.verificationStatus)} />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </>
  );
}
