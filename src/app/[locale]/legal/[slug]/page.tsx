import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CmsArticleView } from "@/components/content/cms-page";
import { getPublishedCached, publishedLocalesCached } from "@/lib/server/cms-pages";
import { SYSTEM_PAGES } from "@/modules/content/service";
import { appUrl, localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";
type Slug = (typeof SYSTEM_PAGES.legal_policy)[number];
const isLegal = (s: string): s is Slug => (SYSTEM_PAGES.legal_policy as readonly string[]).includes(s);

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLegal(slug)) return {};
  const t = await getTranslations({ locale, namespace: "legal" });
  const a = await getPublishedCached("legal_policy", slug, locale);
  return localisedMetadata(locale, `/legal/${slug}`, { title: a?.title ?? t(slug), locales: await publishedLocalesCached("legal_policy", slug), noindex: !a });
}

export default async function LegalPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  if (!isLegal(slug)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("legal");
  const a = await getPublishedCached("legal_policy", slug, locale);
  return <CmsArticleView article={a} locale={locale} fallbackTitle={t(slug)} eyebrow={t("eyebrow")} showDates url={`${appUrl()}/${locale}/legal/${slug}`} />;
}
