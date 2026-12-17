import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Eyebrow, GoldRule, Heading } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { JsonLd } from "@/components/content/json-ld";
import { Markdown } from "@/components/content/markdown";
import { asPublic } from "@/lib/server/db-context";
import { getPublishedCached } from "@/lib/server/cms-pages";
import { listCountries } from "@/modules/intelligence/countries";
import { listPublished } from "@/modules/content/service";
import { appUrl, localisedMetadata } from "@/lib/seo";
import { brand } from "@/config/brand";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return localisedMetadata(locale, "/", { title: t("title"), description: t("description") });
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  // Layout and page render in parallel, so the page must reject unknown locales itself (e.g. /favicon.ico).
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tv = await getTranslations("verification");
  const tr = await getTranslations("regions");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const [countries, news, intro] = await Promise.all([
    asPublic(listCountries),
    asPublic((tx) => listPublished(tx, "news", locale, 3)),
    getPublishedCached("page", "home-intro", locale),
  ]);
  const regions = [...new Set(countries.map((c) => c.region))];

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: locale === "fa" ? brand.nameFa : brand.name, url: `${appUrl()}/${locale}` }} />
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-32">
          <Eyebrow className="animate-rise text-gold">{t("eyebrow")}</Eyebrow>
          <Heading as="h1" className="animate-rise mt-6 max-w-4xl [animation-delay:80ms]">{t("title")}</Heading>
          <GoldRule className="mt-8" />
          <p className="animate-rise mt-8 max-w-2xl text-lg text-white/75 [animation-delay:160ms]">{t("lead")}</p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a href={`/${locale}/contact`} className={buttonClass("onDark", "lg")}>{t("ctaContact")}</a>
            <a href={`/${locale}/countries`} className={buttonClass("ghost", "lg", "!text-paper hover:!text-gold-light")}>{t("ctaCountries")}</a>
          </div>
        </div>
      </section>

      {intro && (
        <section className="mx-auto max-w-7xl px-5 pt-20 md:px-8"><Markdown source={intro.markdown} /></section>
      )}

      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <Heading>{t("principlesTitle")}</Heading>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {(["1", "2", "3"] as const).map((n) => (
            <Card key={n}>
              <GoldRule className="mb-6 w-10" />
              <Heading as="h3">{t(`p${n}t`)}</Heading>
              <p className="mt-3 text-muted">{t(`p${n}d`)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
          <Heading>{t("destinations")}</Heading>
          <p className="mt-4 max-w-2xl text-muted">{t("destinationsNote")}</p>
          <div className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {regions.map((r) => (
              <div key={r}>
                <Eyebrow>{tr(r)}</Eyebrow>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {countries.filter((c) => c.region === r).map((c) => (
                    <li key={c.isoCode}>
                      <a href={`/${locale}/countries/${c.isoCode.toLowerCase()}`} className="flex items-center justify-between gap-3 py-3 hover:text-gold-deep">
                        <span>{names.of(c.isoCode)}</span>
                        <VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {news.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
          <div className="flex items-end justify-between gap-4">
            <Heading>{t("latestNews")}</Heading>
            <a href={`/${locale}/news`} className="text-sm underline underline-offset-4">{t("allNews")}</a>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {news.map((n) => (
              <a key={n.articleId} href={`/${locale}/news/${n.slug}`} className="group">
                <Card className="h-full group-hover:border-gold">
                  <p className="text-xs text-muted">{formatDate(n.publishedAt, locale)}</p>
                  <Heading as="h3" className="mt-2">{n.title}</Heading>
                </Card>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-5 pt-16 md:px-8">
        <Notice tone="warning" title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
      </section>
    </>
  );
}
