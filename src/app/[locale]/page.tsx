import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { JsonLd } from "@/components/content/json-ld";
import { GlobeArt } from "@/components/content/globe-art";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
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
      <section className="hero-bg overflow-hidden text-paper">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-14 pt-10 md:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div>
            <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/5 px-4 py-1.5 text-sm text-gold-light">
              <span className="h-2 w-2 rounded-full bg-gold" />{t("eyebrow")}
            </p>
            <h1 className="animate-rise mt-6 font-[family-name:var(--font-display)] text-4xl font-bold leading-[1.25] text-balance [animation-delay:80ms] md:text-6xl md:leading-[1.15]">
              {t("titleA")} <span className="gold-text">{t("titleB")}</span>
            </h1>
            <p className="animate-rise mt-6 max-w-xl text-lg leading-8 text-white/80 [animation-delay:160ms]">{t("lead")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={`/${locale}/eligibility`} className={buttonClass("onDark", "lg", "rounded-full px-7 shadow-lg shadow-black/20")}>{t("ctaCheck")}</a>
              <a href={`/${locale}/contact`} className="inline-flex h-12 items-center rounded-full border border-white/30 px-7 font-medium text-paper hover:border-gold hover:text-gold-light">{t("ctaContact")}</a>
            </div>
          </div>
          <GlobeArt className="mx-auto w-full max-w-[340px] lg:max-w-[520px]" />
        </div>
        <div className="border-t border-white/10 bg-black/10">
          <div className="mx-auto grid max-w-7xl gap-px px-5 md:grid-cols-3 md:px-8">
            {[
              { href: "/eligibility", t: t("q1t"), d: t("q1d"), icon: "check" },
              { href: "/assistant", t: t("q2t"), d: t("q2d"), icon: "chat" },
              { href: "/professionals", t: t("q3t"), d: t("q3d"), icon: "user" },
            ].map((q) => (
              <a key={q.href} href={`/${locale}${q.href}`} className="group flex items-start gap-4 py-5 md:px-4">
                <Icon name={q.icon} className="mt-1 h-10 w-10 shrink-0 rounded-full bg-gold/15 p-2.5 text-gold" />
                <span>
                  <span className="block font-semibold text-paper group-hover:text-gold-light">{q.t} <span aria-hidden className="inline-block transition group-hover:translate-x-[-3px] ltr:group-hover:translate-x-[3px]">{locale === "fa" ? "←" : "→"}</span></span>
                  <span className="mt-1 block text-sm text-white/65">{q.d}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {intro && (
        <section className="mx-auto max-w-7xl px-5 pt-20 md:px-8"><Markdown source={intro.markdown} /></section>
      )}

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <p className="text-sm font-semibold text-gold-deep">{t("principlesEyebrow")}</p>
        <Heading className="mt-2 !font-bold">{t("principlesTitle")}</Heading>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {([["1", "source"], ["2", "shield"], ["3", "lock"]] as const).map(([n, icon]) => (
            <div key={n} className="rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md max-md:flex max-md:gap-4 md:p-8">
              <Icon name={icon} className="h-12 w-12 shrink-0 rounded-2xl bg-ink p-3 text-gold" />
              <div>
                <h3 className="text-lg font-bold md:mt-5 md:text-xl">{t(`p${n}t`)}</h3>
                <p className="mt-1 leading-7 text-muted md:mt-2">{t(`p${n}d`)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-sky">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-20">
          <p className="text-sm font-semibold text-gold-deep">{t("stepsEyebrow")}</p>
          <Heading className="mt-2 !font-bold">{t("stepsTitle")}</Heading>
          <ol className="mt-8 grid gap-3 md:mt-10 md:grid-cols-4 md:gap-6">
            {(["1", "2", "3", "4"] as const).map((n) => (
              <li key={n} className="relative flex gap-4 rounded-[var(--radius-md)] bg-paper p-5 shadow-sm md:block md:p-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-ink">{Number(n).toLocaleString(LOCALES[locale].intl)}</span>
                <div>
                  <h3 className="font-bold md:mt-4">{t(`s${n}t`)}</h3>
                  <p className="mt-1 text-sm leading-7 text-muted md:mt-2">{t(`s${n}d`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-gold-deep">{t("destEyebrow")}</p>
            <Heading className="mt-2 !font-bold">{t("destinations")}</Heading>
            <p className="mt-3 max-w-2xl text-muted">{t("destinationsNote")}</p>
          </div>
          <a href={`/${locale}/countries`} className="text-sm font-semibold text-gold-deep underline-offset-4 hover:underline">{t("ctaCountries")}</a>
        </div>
        <div className="mt-10 space-y-8">
          {regions.map((r) => (
            <div key={r}>
              <p className="mb-3 text-sm font-semibold text-muted">{tr(r)}</p>
              <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
                {countries.filter((c) => c.region === r).map((c) => (
                  <li key={c.isoCode} className="w-[44vw] max-w-52 shrink-0 snap-start sm:w-auto sm:max-w-none">
                    <a href={`/${locale}/countries/${c.isoCode.toLowerCase()}`} className="flex h-full flex-col gap-2 rounded-[var(--radius-md)] border border-line bg-paper p-4 transition hover:border-gold hover:shadow-md">
                      <span className="flex items-center gap-2">
                        <Flag iso={c.isoCode} className="h-7 w-9" />
                        <span className="font-semibold">{names.of(c.isoCode)}</span>
                      </span>
                      <VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="hero-bg grid items-center gap-6 overflow-hidden rounded-[24px] p-8 text-paper md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <h2 className="text-2xl font-bold md:text-3xl">{t("ctaBandTitle")}</h2>
            <p className="mt-3 max-w-2xl leading-8 text-white/80">{t("ctaBandText")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={`/${locale}/professionals`} className={buttonClass("onDark", "lg", "rounded-full px-7")}>{t("ctaBandButton")}</a>
            <a href={`/${locale}/assistant`} className="inline-flex h-12 items-center rounded-full border border-white/30 px-7 font-medium hover:border-gold hover:text-gold-light">{t("q2t")}</a>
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
