import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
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
const SECTION_ICON: Record<string, string> = {
  overview: "info", eligibility: "user", documents: "source", processing: "clock", family: "family", work_rights: "briefcase",
  renewal: "refresh", permanent_residence: "home", citizenship: "passport", appeals: "scales",
};
const panel = "scroll-mt-24 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm md:p-8";
const h2 = "flex items-center gap-3 text-xl font-bold md:text-2xl";
const h2Icon = "h-10 w-10 shrink-0 rounded-xl bg-sky p-2.5 text-ink";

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
  const th = await getTranslations("home");
  const toc = [
    ...sections.map((x) => ({ id: x.s as string, label: t(`sections.${x.s}`) })),
    { id: "requirements", label: t("requirements") },
    { id: "fees", label: t("fees") },
    { id: "sources", label: t("sources") },
  ];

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
      <PageHero eyebrow={`${country} · ${t(`categories.${data.route.category}`)}`} title={data.route.officialName} media={<Flag iso={iso} className="h-12 w-16" />}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/80">
          <VerificationBadge onDark state={v.verificationStatus} label={tv(v.verificationStatus)} />
          {v.verifiedAt && <span className="inline-flex items-center gap-2"><Icon name="clock" className="h-4 w-4 text-gold" />{t("public.verifiedOn", { date: formatDate(v.verifiedAt, locale) })}</span>}
          {v.effectiveFrom && <span>{t("public.effective", { date: formatDate(v.effectiveFrom, locale) })}</span>}
          <span>{t("public.version", { n: v.versionNumber })}</span>
        </div>
      </PageHero>
      <Container className="grid gap-10 py-10 md:py-14 lg:grid-cols-[260px_1fr]">
        <nav aria-label={t("public.onThisPage")} className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 hidden text-sm font-semibold text-muted lg:block">{t("public.onThisPage")}</p>
          <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 text-sm [scrollbar-width:none] lg:mx-0 lg:grid lg:gap-0 lg:border-s lg:border-line lg:p-0">
            {toc.map((x) => (
              <li key={x.id} className="shrink-0">
                <a href={`#${x.id}`} className="block rounded-full border border-line bg-paper px-4 py-2 font-medium hover:border-gold hover:text-gold-deep lg:-ms-px lg:rounded-none lg:border-0 lg:border-s-2 lg:border-transparent lg:bg-transparent">{x.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {outdated && <Notice tone="warning" title={t("public.outdatedTitle")}>{t("public.outdatedBody")}</Notice>}

          {data.authority && (
            <a href={data.authority.officialUrl} rel="noopener noreferrer" target="_blank" className="flex items-center gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm hover:border-gold">
              <Icon name="shield" className="h-11 w-11 shrink-0 rounded-2xl bg-ink p-2.5 text-gold" />
              <span className="min-w-0 flex-1"><span className="block text-xs text-muted">{t("public.officialAuthority")}</span><span className="block font-bold">{pick(data.authority.name, locale)}</span></span>
              <Icon name="external" className="h-4 w-4 shrink-0 text-gold-deep" />
            </a>
          )}

          {sections.map(({ s, text }) => (
            <section key={s} id={s} className={panel}>
              <h2 className={h2}><Icon name={SECTION_ICON[s] ?? "info"} className={h2Icon} />{t(`sections.${s}`)}</h2>
              <div className="mt-4"><Markdown source={text} /></div>
            </section>
          ))}

          <section id="requirements" className={panel}>
            <h2 className={h2}><Icon name="check" className={h2Icon} />{t("requirements")}</h2>
            {data.requirements.length === 0 ? (
              <p className="mt-4 text-muted">{t("public.noRequirements")}</p>
            ) : (
              <ul className="mt-5 divide-y divide-line">
                {data.requirements.map((r) => {
                  const src = r.sourceId ? sourceById.get(r.sourceId) : undefined;
                  return (
                    <li key={r.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                      <Icon name="check" className="mt-1 h-5 w-5 shrink-0 text-success" />
                      <div className="min-w-0 flex-1">
                        <p className="leading-7">{pick(r.description, locale)}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="rounded-full bg-sky px-2.5 py-0.5 font-medium text-ink">{t(`reqTypes.${r.type}`)}</span>
                          {!r.isMandatory && <span>{t("optional")}</span>}
                          {src && <a href={src.url} rel="noopener noreferrer" target="_blank" className="text-gold-deep underline underline-offset-4">{t("public.seeSource")}</a>}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section id="fees" className={panel}>
            <h2 className={h2}><Icon name="coins" className={h2Icon} />{t("fees")}</h2>
            {data.fees.length === 0 ? (
              <p className="mt-4 text-muted">{t("public.noFees")}</p>
            ) : (
              <ul className="mt-5 divide-y divide-line">
                {data.fees.map((f) => {
                  const src = f.sourceId ? sourceById.get(f.sourceId) : undefined;
                  return (
                    <li key={f.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 first:pt-0 last:pb-0">
                      <span className="font-medium">{pick(f.label, locale)}</span>
                      <bdi dir="ltr" className="text-lg font-bold">{formatMoney(f.amount, f.currency, locale)}</bdi>
                      <span className="w-full text-xs text-muted">{t("effectiveFrom")}: {formatDate(f.effectiveFrom, locale)}{src && <> · <a href={src.url} rel="noopener noreferrer" target="_blank" className="text-gold-deep underline underline-offset-4">{src.publisher}</a></>}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section id="sources" className={panel}>
            <h2 className={h2}><Icon name="source" className={h2Icon} />{t("sources")}</h2>
            <ul className="mt-5 divide-y divide-line">
              {data.sources.map((x) => (
                <li key={x.id} className="py-4 first:pt-0 last:pb-0">
                  <a href={x.url} rel="noopener noreferrer" target="_blank" className="inline-flex items-start gap-2 font-semibold text-gold-deep underline underline-offset-4">{x.title}<Icon name="external" className="mt-1.5 h-3.5 w-3.5 shrink-0" /></a>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <VerificationBadge state={x.verificationStatus} label={tv(x.verificationStatus)} />
                    {t(`sourceTypes.${x.type}`)} · {x.publisher}{x.verifiedAt && ` · ${t("public.sourceVerified", { date: formatDate(x.verifiedAt, locale) })}`}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="hero-bg flex flex-wrap items-center justify-between gap-5 rounded-[24px] p-6 text-paper md:p-8">
            <h2 className="text-xl font-bold">{th("ctaBandTitle")}</h2>
            <div className="flex flex-wrap gap-3">
              <a href={`/${locale}/eligibility?country=${iso.toUpperCase()}`} className={buttonClass("onDark", "md", "rounded-full")}>{th("ctaCheck")}</a>
              <a href={`/${locale}/professionals?country=${iso.toUpperCase()}`} className="inline-flex h-11 items-center rounded-full border border-white/30 px-6 text-sm font-medium hover:border-gold hover:text-gold-light">{th("ctaBandButton")}</a>
            </div>
          </section>

          <Notice title={t("public.disclaimerTitle")}>{t("public.disclaimer")}</Notice>
          <a href={`/${locale}/countries/${iso}`} className="inline-block text-sm text-gold-deep underline underline-offset-4">{t("public.backToCountry")}</a>
        </div>
      </Container>
    </>
  );
}
