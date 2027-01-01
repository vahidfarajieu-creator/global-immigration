import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pricingPlans } from "@/db/schema";
import { Card, Heading } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/notice";
import { Markdown } from "@/components/content/markdown";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { getPublishedCached } from "@/lib/server/cms-pages";
import { localisedMetadata } from "@/lib/seo";
import { formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return localisedMetadata(locale, "/pricing", { title: t("title"), description: t("lead") });
}

function pick(localised: unknown, locale: string): string {
  const m = (localised ?? {}) as Record<string, string>;
  return m[locale] ?? m.en ?? "";
}

/** Prices come only from active pricing_plans rows managed by finance/admin staff. */
export default async function PricingPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const intro = await getPublishedCached("page", "pricing-intro", locale);
  const plans = await asPublic((tx) =>
    tx.select().from(pricingPlans).where(eq(pricingPlans.isActive, true)).orderBy(asc(pricingPlans.amount)),
  );
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <Container className="space-y-10 py-16">
        {intro && <Markdown source={intro.markdown} />}
        {plans.length === 0 ? (
          <EmptyState icon="coins" title={t("emptyTitle")} action={<a href={`/${locale}/contact`} className={buttonClass()}>{t("askPrice")}</a>}>{t("empty")}</EmptyState>
        ) : (
          (["client", "employer", "professional"] as const).filter((who) => plans.some((p) => p.audience === who)).map((who) => (
            <section key={who} className="space-y-6">
              {plans.some((p) => p.audience !== "client") && <h2 className="text-2xl font-bold">{t(`audience.${who}`)}</h2>}
              <div className="grid gap-6 md:grid-cols-3">
                {plans.filter((p) => p.audience === who).map((p) => (
                  <Card key={p.id}>
                    <Heading as="h3">{pick(p.name, locale)}</Heading>
                    <p className="mt-4 font-[family-name:var(--font-display)] text-3xl">{formatMoney(p.amount, p.currency, locale, { toman: p.currency === "IRR" })}</p>
                    <p className="text-sm text-muted">{t(`interval.${p.interval}`)}</p>
                    <ul className="mt-6 space-y-2 text-sm">
                      {(p.features as Array<Record<string, string>>).map((f, i) => <li key={i} className="flex gap-2"><Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-success" />{f[locale] ?? f.en}</li>)}
                    </ul>
                  </Card>
                ))}
              </div>
            </section>
          ))
        )}
        <p className="text-center text-sm text-muted">{t("govFeesNote")}</p>
      </Container>
    </>
  );
}
