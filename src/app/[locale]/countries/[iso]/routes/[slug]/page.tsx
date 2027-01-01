import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { Container, PageHero } from "@/components/content/page-shell";
import { Markdown } from "@/components/content/markdown";
import { JsonLd } from "@/components/content/json-ld";
import { asPublic } from "@/lib/server/db-context";
import { getPublishedRoute } from "@/modules/intelligence/service";
import { ROUTE_SECTIONS, sectionText } from "@/modules/intelligence/route-content";
import { appUrl, localisedMetadata } from "@/lib/seo";
import { formatDate, formatMoney } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: Locale; iso: string; slug: string }>;
const SLUG = /^[a-z0-9-]{1,120}$/;

function pick(localised: unknown, locale: string): string {
  const m = (localised ?? {}) as Record<string, string>;
  return m[locale] ?? m.en ?? Object.values(m)[0] ?? "";
}

const load = (iso: string, slug: string) => asPublic((tx) => getPublishedRoute(tx, iso, slug));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, iso, slug } = await params;
  if (!/^[a-z]{2}$/.test(iso) || !SLUG.test(slug)) return {};
  const data = await load(iso, slug);
  if (!data) return {};
  const country = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(iso.toUpperCase()) ?? iso;
  const overview = sectionText(data.version.content, locale, "overview").slice(0, 160);
  return localisedMetadata(locale, `/countries/${iso}/routes/${slug}`, {
    title: `${data.route.officialName} · ${country}`,
    description: overview || undefined,
    noindex: data.version.verificationStatus !== "verified",
  });
}

export default async function RoutePage({ params }: { params: Params }) {
  const { locale, iso, slug } = await params;
  if (!/^[a-z]{2}$/.test(iso) || !SLUG.test(slug)) notFound();
  setRequestLocale(locale);
  const data = await load(iso, slug);
  if (!data) notFound();
  const t = await getTranslations("intel");
  const tv = await getTranslations("verification");
  const country = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(iso.toUpperCase()) ?? iso;
  const v = data.version;
  const outdated = v.verificationStatus !== "verified";
  const sourceById = new Map(data.sources.map((s) => [s.id, s]));
  const sections = ROUTE_SECTIONS.map((s) => ({ s, text: sectionText(v.content, locale, s) })).filter((x) => x.text);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: data.route.officialName,
          url: `${appUrl()}/${locale}/countries/${iso}/routes/${slug}`,
          dateModified: (v.verifiedAt ?? v.updatedAt).toISOString(),
          citation: data.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url, publisher: s.publisher })),
        }}
      />
      <PageHero eyebrow={`${country} · ${t(`categories.${data.route.category}`)}`} title={data.route.officialName} />
      <Container className="space-y-12 py-16">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <VerificationBadge state={v.verificationStatus} label={tv(v.verificationStatus)} />
          <span className="text-muted">{t("public.version", { n: v.versionNumber })}</span>
          {v.verifiedAt && <span className="text-muted">{t("public.verifiedOn", { date: formatDate(v.verifiedAt, locale) })}</span>}
          {v.effectiveFrom && <span className="text-muted">{t("public.effective", { date: formatDate(v.effectiveFrom, locale) })}</span>}
        </div>

        {outdated && <Notice tone="warning" title={t("public.outdatedTitle")}>{t("public.outdatedBody")}</Notice>}

        {data.authority && (
          <p className="text-sm">
            <span className="text-muted">{t("public.officialAuthority")}: </span>
            <a href={data.authority.officialUrl} rel="noopener noreferrer" target="_blank" className="text-gold-deep underline">{pick(data.authority.name, locale)}</a>
          </p>
        )}

        {sections.map(({ s, text }) => (
          <section key={s} id={s}>
            <Heading>{t(`sections.${s}`)}</Heading>
            <div className="mt-4"><Markdown source={text} /></div>
          </section>
        ))}

        <section>
          <Heading>{t("requirements")}</Heading>
          {data.requirements.length === 0 ? (
            <p className="mt-4 text-muted">{t("public.noRequirements")}</p>
          ) : (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {data.requirements.map((r) => {
                const src = r.sourceId ? sourceById.get(r.sourceId) : undefined;
                return (
                  <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-3 py-3">
                    <span>
                      <span className="me-2 text-xs uppercase tracking-wide text-muted">{t(`reqTypes.${r.type}`)}</span>
                      {pick(r.description, locale)}
                      {!r.isMandatory && <span className="ms-2 text-xs text-muted">({t("optional")})</span>}
                    </span>
                    {src && <a href={src.url} rel="noopener noreferrer" target="_blank" className="text-xs text-gold-deep underline">{t("public.seeSource")}</a>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <Heading>{t("fees")}</Heading>
          {data.fees.length === 0 ? (
            <p className="mt-4 text-muted">{t("public.noFees")}</p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-start text-muted">
                  <tr>
                    <th className="py-2 text-start font-medium">{t("public.fee")}</th>
                    <th className="py-2 text-start font-medium">{t("amount")}</th>
                    <th className="py-2 text-start font-medium">{t("effectiveFrom")}</th>
                    <th className="py-2 text-start font-medium">{t("source")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-y border-line">
                  {data.fees.map((f) => {
                    const src = f.sourceId ? sourceById.get(f.sourceId) : undefined;
                    return (
                      <tr key={f.id}>
                        <td className="py-3">{pick(f.label, locale)}</td>
                        <td className="py-3"><bdi dir="ltr">{formatMoney(f.amount, f.currency, locale)}</bdi></td>
                        <td className="py-3">{formatDate(f.effectiveFrom, locale)}</td>
                        <td className="py-3">{src && <a href={src.url} rel="noopener noreferrer" target="_blank" className="text-gold-deep underline">{src.publisher}</a>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <Heading>{t("sources")}</Heading>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {data.sources.map((s) => (
              <li key={s.id}>
                <Card className="!p-5">
                  <p className="text-xs uppercase tracking-wide text-muted">{t(`sourceTypes.${s.type}`)} · {s.publisher}</p>
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="mt-1 block font-semibold text-gold-deep underline">{s.title}</a>
                  <p className="mt-2 flex items-center gap-2 text-xs text-muted">
                    <VerificationBadge state={s.verificationStatus} label={tv(s.verificationStatus)} />
                    {s.verifiedAt && t("public.sourceVerified", { date: formatDate(s.verifiedAt, locale) })}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <Notice title={t("public.disclaimerTitle")}>{t("public.disclaimer")}</Notice>
        <a href={`/${locale}/countries/${iso}`} className="inline-block text-sm text-gold-deep underline">{t("public.backToCountry")}</a>
      </Container>
    </>
  );
}
