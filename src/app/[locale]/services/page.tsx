import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/notice";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { listPublished } from "@/modules/content/service";
import { localisedMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";
const SERVICE_ICON: Record<string, string> = {
  "initial-assessment": "check", "work-visa": "briefcase", "study-visa": "book", "family-visa": "family",
  "investment-business": "coins", "document-review": "source",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return localisedMetadata(locale, "/services", { title: t("services.title"), description: t("services.lead") });
}

export default async function ListPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("listing");
  const tc = await getTranslations("common");
  const tn = await getTranslations("nav");
  const items = await asPublic((tx) => listPublished(tx, "service", locale));
  return (
    <>
      <PageHero title={t("services.title")} lead={t("services.lead")} />
      <Container className="py-16">
        {items.length === 0 ? (
          <EmptyState icon="star" title={tc("emptyTitle")} action={<a href={`/${locale}/contact`} className={buttonClass("primary", "md", "rounded-full")}>{tn("contact")}</a>}>{t("services.empty")}</EmptyState>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => (
              <a key={a.articleId} href={`/${locale}/services/${a.slug}`} className="group">
                <div className="flex h-full flex-col rounded-[var(--radius-md)] border border-line bg-paper p-6 shadow-sm transition group-hover:-translate-y-0.5 group-hover:border-gold group-hover:shadow-md">
                  <Icon name={SERVICE_ICON[a.slug] ?? "star"} className="mb-4 h-12 w-12 rounded-2xl bg-ink p-3 text-gold" />
                  <h2 className="text-lg font-bold">{a.title}</h2>
                  {a.summary && <p className="mt-2 leading-7 text-muted">{a.summary}</p>}
                  <span className="mt-auto pt-5 text-sm font-semibold text-gold-deep">{tc("readMore")} <span aria-hidden="true">{locale === "fa" ? "←" : "→"}</span></span>
                </div>
              </a>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
