import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Eyebrow } from "@/components/ui/card";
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
      <Container className="grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-3">
        {regions.map((region) => (
          <section key={region} aria-labelledby={`r-${region}`}>
            <Eyebrow id={`r-${region}`}>{tr(region)}</Eyebrow>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {rows.filter((r) => r.region === region).map((c) => (
                <li key={c.isoCode}>
                  <a href={`/${locale}/countries/${c.isoCode.toLowerCase()}`} className="flex items-center justify-between gap-3 py-3 hover:text-gold-deep">
                    <span>{names.of(c.isoCode)}</span>
                    <VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} />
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
