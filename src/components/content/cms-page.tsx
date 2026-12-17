import { getTranslations } from "next-intl/server";
import { Markdown } from "./markdown";
import { JsonLd } from "./json-ld";
import { Container, PageHero } from "./page-shell";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/i18n/format";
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
}: {
  article: PublishedArticle | null;
  locale: Locale;
  fallbackTitle: string;
  eyebrow?: string;
  showDates?: boolean;
  url: string;
}) {
  const t = await getTranslations("common");
  if (!article) {
    return (
      <>
        <PageHero eyebrow={eyebrow} title={fallbackTitle} />
        <Container className="py-16">
          <Notice title={t("preparingTitle")}>{t("preparingBody")}</Notice>
        </Container>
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
      <Container className="py-16">
        {showDates && (
          <p className="mb-8 text-sm text-muted">
            {t("published")}: {formatDate(article.publishedAt, locale)} · {t("version")} {article.versionNumber}
          </p>
        )}
        <Markdown source={article.markdown} />
      </Container>
    </>
  );
}
