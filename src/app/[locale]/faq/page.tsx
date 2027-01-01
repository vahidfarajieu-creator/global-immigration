import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Heading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/notice";
import { Markdown } from "@/components/content/markdown";
import { JsonLd } from "@/components/content/json-ld";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { listPublished } from "@/modules/content/service";
import { splitFaq } from "@/modules/content/faq";
import { localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return localisedMetadata(locale, "/faq", { title: t("faq.title"), description: t("faq.lead") });
}

/** Each FAQ article is a topic; every `## heading` inside it is a question and the text below it the answer. */
export default async function FaqPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("listing");
  const tc = await getTranslations("common");
  const topics = await asPublic((tx) => listPublished(tx, "faq", locale));
  const all = topics.flatMap((a) => splitFaq(a.markdown));
  return (
    <>
      {all.length > 0 && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          inLanguage: locale,
          mainEntity: all.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })),
        }} />
      )}
      <PageHero title={t("faq.title")} lead={t("faq.lead")} />
      <Container className="max-w-4xl py-16">
        {topics.length === 0 && <EmptyState icon="chat" title={tc("emptyTitle")}>{t("faq.empty")}</EmptyState>}
        <div className="space-y-14">
          {topics.map((topic) => (
            <section key={topic.articleId}>
              <Heading>{topic.title}</Heading>
              <div className="mt-6 space-y-3">
                {splitFaq(topic.markdown).map((q) => (
                  <details key={q.question} className="group rounded-[var(--radius-md)] border border-line bg-paper shadow-sm open:border-gold">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold after:flex after:h-8 after:w-8 after:shrink-0 after:items-center after:justify-center after:rounded-full after:bg-sky after:text-lg after:content-['+'] group-open:after:bg-gold group-open:after:content-['−'] [&::-webkit-details-marker]:hidden">{q.question}</summary>
                    <div className="px-5 pb-5 leading-8 text-muted"><Markdown source={q.answer} /></div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Container>
    </>
  );
}
