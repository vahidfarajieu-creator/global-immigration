import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/notice";
import { Container, PageHero } from "@/components/content/page-shell";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asPublic } from "@/lib/server/db-context";
import { localisedMetadata } from "@/lib/seo";
import { listCountries } from "@/modules/intelligence/countries";
import { LANGUAGES, listDirectory, SPECIALISMS } from "@/modules/professionals/service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "professionals" });
  return localisedMetadata(locale, "/professionals", { title: t("title"), description: t("lead") });
}

const pick = <T extends string>(v: string | undefined, list: readonly T[]) => (v && (list as readonly string[]).includes(v) ? (v as T) : undefined);

export default async function ProfessionalsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ country?: string; language?: string; specialism?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("professionals");
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const sep = LOCALES[locale].dir === "rtl" ? "، " : ", ";
  const lang = new Intl.DisplayNames([LOCALES[locale].intl], { type: "language" });
  const countryList = await asPublic(listCountries);
  const country = sp.country && /^[a-z]{2}$/i.test(sp.country) ? sp.country.toUpperCase() : undefined;
  const filter = { country, language: pick(sp.language, LANGUAGES), specialism: pick(sp.specialism, SPECIALISMS) };
  const rows = await asPublic((tx) => listDirectory(tx, filter));
  const sel = "h-12 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base";
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}><div className="h-10" /></PageHero>
      <Container className="space-y-10 py-14">
        <form method="get" className="relative z-10 -mt-20 grid gap-4 rounded-[24px] border border-line bg-paper p-5 shadow-xl shadow-ink/10 md:-mt-24 md:grid-cols-4 md:items-end md:p-7">
          <label className="flex flex-col gap-1.5 text-sm font-medium">{t("filterCountry")}
            <select name="country" defaultValue={country ?? ""} className={sel}>
              <option value="">{t("any")}</option>
              {countryList.map((c) => <option key={c.isoCode} value={c.isoCode}>{region.of(c.isoCode) ?? c.isoCode}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">{t("filterLanguage")}
            <select name="language" defaultValue={filter.language ?? ""} className={sel}>
              <option value="">{t("any")}</option>
              {LANGUAGES.map((l) => <option key={l} value={l}>{lang.of(l) ?? l}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">{t("filterSpecialism")}
            <select name="specialism" defaultValue={filter.specialism ?? ""} className={sel}>
              <option value="">{t("any")}</option>
              {SPECIALISMS.map((s) => <option key={s} value={s}>{t(`specialisms.${s}`)}</option>)}
            </select>
          </label>
          <button className={buttonClass("onDark", "md", "h-12")}>{t("search")}</button>
        </form>

        <p className="flex max-w-3xl items-start gap-3 text-sm leading-7 text-muted"><Icon name="shield" className="mt-0.5 h-6 w-6 shrink-0 text-gold-deep" />{t("howVerified")}</p>

        {rows.length === 0 ? (
          <EmptyState icon="user" title={filter.country || filter.language || filter.specialism ? t("noneMatch") : t("noneYet")} action={<a href={`/${locale}/contact`} className={buttonClass()}>{t("contactCta")}</a>} />
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((p) => {
              const bio = (p.bio ?? {}) as Record<string, string>;
              const text = bio[locale] || bio.fa || bio.en || "";
              return (
                <li key={p.id}>
                  <a href={`/${locale}/professionals/${p.slug}`} className="flex h-full flex-col rounded-[var(--radius-md)] border border-line bg-paper p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-gold hover:shadow-md">
                    <span className="flex items-center gap-4">
                      <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-bold text-gold">{[...p.name.trim()][0]}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-bold">{p.name}</span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-success"><Icon name="shield" className="h-4 w-4" />{t("verified")}</span>
                      </span>
                    </span>
                    {text && <span className="mt-4 line-clamp-3 leading-7 text-muted">{text}</span>}
                    <span className="mt-auto block pt-5 text-sm"><span aria-hidden="true" className="mb-4 block h-px bg-line" />
                      <span className="flex flex-wrap items-center gap-2">{p.countries.map((c) => <span key={c} className="inline-flex items-center gap-1.5"><Flag iso={c} className="h-4 w-6 !rounded-[3px]" />{region.of(c) ?? c}</span>)}</span>
                      <span className="mt-2 flex items-center gap-2 text-muted"><Icon name="chat" className="h-4 w-4" />{p.languages.map((l) => lang.of(l) ?? l).join(sep)}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </Container>
    </>
  );
}
