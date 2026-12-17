import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CmsArticleView } from "@/components/content/cms-page";
import { getPublishedCached, publishedLocalesCached } from "@/lib/server/cms-pages";
import { appUrl, localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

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
  return <CmsArticleView article={a} locale={locale} fallbackTitle={t("employers")} url={`${appUrl()}/${locale}${PATH}`} />;
}
