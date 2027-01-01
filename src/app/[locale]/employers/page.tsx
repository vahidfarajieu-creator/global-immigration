import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CmsArticleView } from "@/components/content/cms-page";
import { getPublishedCached, publishedLocalesCached } from "@/lib/server/cms-pages";
import { appUrl, localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

import { Container } from "@/components/content/page-shell";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export const dynamic = "force-dynamic";
const SLUG = "employer-solutions";
const PATH = "/employers";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  const a = await getPublishedCached("page", SLUG, locale);
  return localisedMetadata(locale, PATH, {
    title: a?.seoTitle ?? a?.title ?? t("employers"),
    description: a?.seoDescription ?? a?.summary,
    locales: await publishedLocalesCached("page", SLUG),
    noindex: !a,
  });
}

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("nav");
  const a = await getPublishedCached("page", SLUG, locale);
  const te = await getTranslations("employersPage");
  return <CmsArticleView article={a} locale={locale} fallbackTitle={t("employers")} url={`${appUrl()}/${locale}${PATH}`}>
      <Container className="py-12 md:py-16">
        <p className="max-w-3xl text-lg leading-9 text-muted">{te("lead")}</p>
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {([["user", "f1"], ["clock", "f2"], ["shield", "f3"], ["source", "f4"], ["coins", "f5"], ["chart", "f6"]] as const).map(([icon, k]) => (
            <li key={k} className="flex gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm md:block md:p-7">
              <Icon name={icon} className="h-12 w-12 shrink-0 rounded-2xl bg-ink p-3 text-gold" />
              <div><h2 className="font-bold md:mt-5 md:text-lg">{te(`${k}t`)}</h2><p className="mt-1 leading-7 text-muted">{te(`${k}d`)}</p></div>
            </li>
          ))}
        </ul>
        <div className="hero-bg mt-12 flex flex-wrap items-center justify-between gap-6 rounded-[24px] p-7 text-paper md:p-10">
          <div><h2 className="text-2xl font-bold">{te("ctaTitle")}</h2><p className="mt-2 max-w-xl leading-8 text-white/80">{te("ctaBody")}</p></div>
          <div className="flex flex-wrap gap-3">
            <a href={`/${locale}/register`} className={buttonClass("onDark", "lg")}>{te("ctaRegister")}</a>
            <a href={`/${locale}/contact`} className="inline-flex h-13 items-center rounded-full border border-white/30 px-7 font-medium hover:border-gold hover:text-gold-light">{t("contact")}</a>
          </div>
        </div>
      </Container>
    </CmsArticleView>;
}
