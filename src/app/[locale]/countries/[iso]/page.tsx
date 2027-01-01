import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { CATEGORY_ICON } from "@/components/content/category-icon";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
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
  if (/^[A-Za-z]{2}$/.test(iso) && iso !== iso.toLowerCase()) permanentRedirect(`/${locale}/countries/${iso.toLowerCase()}`);
  if (!/^[a-z]{2}$/.test(iso)) notFound();
  setRequestLocale(locale);
  const data = await asPublic((tx) => getCountryPublic(tx, iso));
  if (!data) notFound();
  const t = await getTranslations("countries");
  const tv = await getTranslations("verification");
  const tr = await getTranslations("regions");
  const ti = await getTranslations("intel");
  const th = await getTranslations("home");
  const name = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(data.country.isoCode) ?? data.country.isoCode;
  const c = data.country;
  const profile = (c.profile ?? {}) as Record<string, { summary?: string } | undefined>;
  const summary = profile[locale]?.summary ?? "";
  return (
    <>
      <PageHero eyebrow={tr(c.region)} title={t("detailTitle", { name })} media={<Flag iso={c.isoCode} className="h-12 w-16 md:h-16 md:w-22" />}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/80">
          <VerificationBadge onDark state={c.verificationStatus} label={tv(c.verificationStatus)} />
          <span className="inline-flex items-center gap-2"><Icon name="clock" className="h-4 w-4 text-gold" />{t("lastReviewed")}: {c.lastReviewedAt ? formatDate(c.lastReviewedAt, locale) : t("notReviewed")}</span>
        </div>
      </PageHero>
      <Container className="grid gap-10 py-12 md:py-16 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-12">
          {c.verificationStatus !== "verified" && <Notice tone="warning" title={t("notVerifiedTitle")}>{t("notVerifiedBody")}</Notice>}
          {c.verificationStatus === "verified" && summary && <Markdown source={summary} />}

          <section>
            <h2 className="text-2xl font-bold">{t("routes")}</h2>
            {data.routes.length === 0 ? (
              <p className="mt-4 rounded-[var(--radius-md)] border border-dashed border-line bg-paper p-6 leading-7 text-muted">{t("noneVerified")}</p>
            ) : (
              <ul className="mt-6 grid gap-4 md:grid-cols-2">
                {data.routes.map((r) => (
                  <li key={r.slug}>
                    <a href={`/${locale}/countries/${iso}/routes/${r.slug}`} className="group flex h-full gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-gold hover:shadow-md">
                      <Icon name={CATEGORY_ICON[r.category] ?? "passport"} className="h-12 w-12 shrink-0 rounded-2xl bg-ink p-3 text-gold" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-gold-deep">{ti(`categories.${r.category}`)}</span>
                        <span className="mt-0.5 block font-bold group-hover:text-gold-deep">{r.officialName}</span>
                        {r.verifiedAt && <span className="mt-2 block text-xs text-muted">{t("verifiedOn")} {formatDate(r.verifiedAt, locale)}</span>}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {!c.adviceEnabled && <Notice title={t("adviceTitle")}>{t("adviceBody")}</Notice>}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-[var(--radius-md)] border border-line bg-paper p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold"><Icon name="shield" className="h-5 w-5 text-gold-deep" />{t("authorities")}</h2>
            {data.authorities.length === 0 ? (
              <p className="mt-3 text-sm leading-7 text-muted">{t("noneVerified")}</p>
            ) : (
              <ul className="mt-4 divide-y divide-line text-sm">
                {data.authorities.map((a) => (
                  <li key={a.officialUrl} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-semibold leading-6">{pick(a.name, locale)}</p>
                    <a href={a.officialUrl} rel="noopener noreferrer" target="_blank" className="mt-1 inline-flex items-center gap-1.5 break-all text-gold-deep underline underline-offset-4"><bdi dir="ltr">{new URL(a.officialUrl).hostname}</bdi><Icon name="external" className="h-3.5 w-3.5 shrink-0" /></a>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="hero-bg rounded-[var(--radius-md)] p-6 text-paper">
            <h2 className="text-lg font-bold">{t("nextTitle")}</h2>
            <p className="mt-2 text-sm leading-7 text-white/80">{t("nextBody")}</p>
            <div className="mt-5 grid gap-2.5">
              <a href={`/${locale}/eligibility?country=${c.isoCode}`} className={buttonClass("onDark", "md", "rounded-full")}>{th("ctaCheck")}</a>
              <a href={`/${locale}/professionals?country=${c.isoCode}`} className="inline-flex h-11 items-center justify-center rounded-full border border-white/30 text-sm font-medium hover:border-gold hover:text-gold-light">{th("ctaBandButton")}</a>
            </div>
          </section>
        </aside>
      </Container>
    </>
  );
}
