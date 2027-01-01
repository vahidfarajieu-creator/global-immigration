import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Markdown } from "./markdown";
import { JsonLd } from "./json-ld";
import { Container, PageHero } from "./page-shell";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/notice";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import type { PublishedArticle } from "@/modules/content/service";

/**
 * Renders a published CMS article, or an honest "being prepared" notice when nothing is published yet
 * in this language. Never shows placeholder copy as if it were real.
 */
export async function CmsArticleView({
  article,
  locale,
  fallbackTitle,
  eyebrow,
  showDates = false,
  url,
  children,
}: {
  article: PublishedArticle | null;
  locale: Locale;
  fallbackTitle: string;
  eyebrow?: string;
  showDates?: boolean;
  url: string;
  /** Built-in blocks shown under the article (and instead of the "being prepared" notice when nothing is published). */
  children?: ReactNode;
}) {
  const t = await getTranslations("common");
  const tn = await getTranslations("nav");
  if (!article) {
    return (
      <>
        <PageHero eyebrow={eyebrow} title={fallbackTitle} />
        {children ?? <Container className="py-16">
          <EmptyState icon="source" title={t("preparingTitle")} action={<a href={`/${locale}/contact`} className={buttonClass()}>{tn("contact")}</a>}>{t("preparingBody")}</EmptyState>
        </Container>}
      </>
    );
  }
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": article.type === "news" ? "NewsArticle" : "Article",
          headline: article.title,
          description: article.summary ?? undefined,
          inLanguage: locale,
          datePublished: article.publishedAt.toISOString(),
          dateModified: article.updatedAt.toISOString(),
          mainEntityOfPage: url,
        }}
      />
      <PageHero eyebrow={eyebrow} title={article.title} lead={article.summary} />
      <Container className="grid items-start gap-8 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="rounded-[24px] border border-line bg-paper p-6 shadow-sm md:p-10">
          {showDates && (
            <p className="mb-6 text-sm text-muted">
              {t("published")}: {formatDate(article.publishedAt, locale)} · {t("version")} {formatNumber(article.versionNumber, locale)}
            </p>
          )}
          <Markdown source={article.markdown} />
        </article>
        <aside className="hero-bg rounded-[24px] p-6 text-paper lg:sticky lg:top-24">
          <Icon name="chat" className="h-12 w-12 rounded-2xl bg-gold/15 p-3 text-gold" />
          <p className="mt-4 text-lg font-bold">{t("asideTitle")}</p>
          <p className="mt-2 text-sm leading-7 text-white/80">{t("asideBody")}</p>
          <div className="mt-5 grid gap-2.5">
            <a href={`/${locale}/professionals`} className={buttonClass("onDark")}>{tn("professionals")}</a>
            <a href={`/${locale}/contact`} className="inline-flex h-11 items-center justify-center rounded-full border border-white/30 text-sm font-medium hover:border-gold hover:text-gold-light">{tn("contact")}</a>
          </div>
        </aside>
      </Container>
      {children}
    </>
  );
}
