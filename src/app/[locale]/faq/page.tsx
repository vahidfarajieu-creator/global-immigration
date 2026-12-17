import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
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
      <Container className="py-16">
        {topics.length === 0 && <Notice title={tc("emptyTitle")}>{t("faq.empty")}</Notice>}
        <div className="space-y-14">
          {topics.map((topic) => (
            <section key={topic.articleId}>
              <Heading>{topic.title}</Heading>
              <div className="mt-6 divide-y divide-line border-y border-line">
                {splitFaq(topic.markdown).map((q) => (
                  <details key={q.question} className="group py-4">
                    <summary className="cursor-pointer list-none font-medium marker:hidden after:float-end after:text-gold after:content-['+'] group-open:after:content-['−']">{q.question}</summary>
                    <div className="mt-3 text-muted"><Markdown source={q.answer} /></div>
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
