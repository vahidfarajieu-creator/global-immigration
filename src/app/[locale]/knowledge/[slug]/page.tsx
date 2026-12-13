import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CmsArticleView } from "@/components/content/cms-page";
import { getPublishedCached, publishedLocalesCached } from "@/lib/server/cms-pages";
import { appUrl, localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!SLUG_RE.test(slug)) return {};
  const a = await getPublishedCached("knowledge", slug, locale);
  if (!a) return {};
  return localisedMetadata(locale, `/knowledge/${slug}`, {
    title: a.seoTitle ?? a.title,
    description: a.seoDescription ?? a.summary,
    locales: await publishedLocalesCached("knowledge", slug),
  });
}

export default async function DetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  setRequestLocale(locale);
  const a = await getPublishedCached("knowledge", slug, locale);
  if (!a) notFound();
  const t = await getTranslations("listing");
  return <CmsArticleView article={a} locale={locale} fallbackTitle={a.title} eyebrow={t("knowledge.title")} showDates url={`${appUrl()}/${locale}/knowledge/${slug}`} />;
}
