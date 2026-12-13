import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { listPublished } from "@/modules/content/service";
import { localisedMetadata } from "@/lib/seo";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return localisedMetadata(locale, "/news", { title: t("news.title"), description: t("news.lead") });
}

export default async function ListPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("listing");
  const tc = await getTranslations("common");
  const items = await asPublic((tx) => listPublished(tx, "news", locale));
  return (
    <>
      <PageHero title={t("news.title")} lead={t("news.lead")} />
      <Container className="py-16">
        {items.length === 0 ? (
          <Notice title={tc("emptyTitle")}>{t("news.empty")}</Notice>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => (
              <a key={a.articleId} href={`/${locale}/news/${a.slug}`} className="group">
                <Card className="h-full transition-colors group-hover:border-gold">
                  <p className="text-xs text-muted">{formatDate(a.publishedAt, locale)}</p>
                  <Heading as="h3" className="mt-2">{a.title}</Heading>
                  {a.summary && <p className="mt-3 text-sm text-muted">{a.summary}</p>}
                </Card>
              </a>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
