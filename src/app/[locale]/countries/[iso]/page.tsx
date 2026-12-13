import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { getCountryPublic } from "@/modules/intelligence/countries";
import { localisedMetadata } from "@/lib/seo";
import { formatDate } from "@/i18n/format";
import { Markdown } from "@/components/content/markdown";
import { LOCALES, type Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

function pick(localised: unknown, locale: string): string {
  const m = (localised ?? {}) as Record<string, string>;
  return m[locale] ?? m.en ?? Object.values(m)[0] ?? "";
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; iso: string }> }): Promise<Metadata> {
  const { locale, iso } = await params;
  if (!/^[a-z]{2}$/.test(iso)) return {};
  const t = await getTranslations({ locale, namespace: "countries" });
  const name = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(iso.toUpperCase()) ?? iso;
  const data = await asPublic((tx) => getCountryPublic(tx, iso));
  return localisedMetadata(locale, `/countries/${iso}`, { title: t("detailTitle", { name }), noindex: data?.country.verificationStatus !== "verified" });
}

export default async function CountryPage({ params }: { params: Promise<{ locale: Locale; iso: string }> }) {
  const { locale, iso } = await params;
  if (!/^[a-z]{2}$/.test(iso)) notFound();
  setRequestLocale(locale);
  const data = await asPublic((tx) => getCountryPublic(tx, iso));
  if (!data) notFound();
  const t = await getTranslations("countries");
  const tv = await getTranslations("verification");
  const tr = await getTranslations("regions");
  const name = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(data.country.isoCode) ?? data.country.isoCode;
  const c = data.country;
  const profile = (c.profile ?? {}) as Record<string, { summary?: string } | undefined>;
  const summary = profile[locale]?.summary ?? "";
  return (
    <>
      <PageHero eyebrow={tr(c.region)} title={t("detailTitle", { name })} />
      <Container className="space-y-10 py-16">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} />
          <span className="text-muted">
            {t("lastReviewed")}: {c.lastReviewedAt ? formatDate(c.lastReviewedAt, locale) : t("notReviewed")}
          </span>
        </div>
        {c.verificationStatus !== "verified" && <Notice tone="warning" title={t("notVerifiedTitle")}>{t("notVerifiedBody")}</Notice>}

        {c.verificationStatus === "verified" && summary && <Markdown source={summary} />}

        <section>
          <Heading>{t("authorities")}</Heading>
          {data.authorities.length === 0 ? (
            <p className="mt-4 text-muted">{t("noneVerified")}</p>
          ) : (
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {data.authorities.map((a) => (
                <li key={a.officialUrl}>
                  <Card className="!p-5">
                    <p className="font-semibold">{pick(a.name, locale)}</p>
                    <a href={a.officialUrl} rel="noopener noreferrer" target="_blank" className="mt-1 block break-all text-sm text-gold-deep underline" dir="ltr">{a.officialUrl}</a>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <Heading>{t("routes")}</Heading>
          {data.routes.length === 0 ? (
            <p className="mt-4 text-muted">{t("noneVerified")}</p>
          ) : (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {data.routes.map((r) => (
                <li key={r.slug} className="flex justify-between gap-4 py-3">
                  <a href={`/${locale}/countries/${iso}/routes/${r.slug}`} className="text-gold-deep underline">{r.officialName}</a>
                  {r.verifiedAt && <span className="text-sm text-muted">{t("verifiedOn")} {formatDate(r.verifiedAt, locale)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
        {!c.adviceEnabled && <Notice title={t("adviceTitle")}>{t("adviceBody")}</Notice>}
      </Container>
    </>
  );
}
