import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
  const sel = "h-11 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base";
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="space-y-10 py-14">
        <form method="get" className="grid gap-4 md:grid-cols-4 md:items-end">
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
          <button className="h-11 rounded-[var(--radius-sm)] bg-ink px-6 text-sm font-medium text-paper hover:bg-charcoal">{t("search")}</button>
        </form>

        <p className="max-w-3xl border-s-2 border-gold ps-4 text-sm leading-7 text-muted">{t("howVerified")}</p>

        {rows.length === 0 ? (
          <p className="rounded-[var(--radius-md)] border border-line bg-paper p-6 text-sm leading-7 text-muted">{filter.country || filter.language || filter.specialism ? t("noneMatch") : t("noneYet")}</p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((p) => {
              const bio = (p.bio ?? {}) as Record<string, string>;
              const text = bio[locale] || bio.fa || bio.en || "";
              return (
                <li key={p.id}>
                  <a href={`/${locale}/professionals/${p.slug}`} className="flex h-full flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-paper p-6 hover:border-gold">
                    <span className="text-xs font-medium uppercase tracking-wider text-success">✓ {t("verified")}</span>
                    <span className="font-[family-name:var(--font-display)] text-xl">{p.name}</span>
                    {text && <span className="line-clamp-3 text-sm leading-7 text-muted">{text}</span>}
                    <span className="mt-auto text-sm">{t("actsFor")}: {p.countries.length ? p.countries.map((c) => region.of(c) ?? c).join(sep) : "—"}</span>
                    <span className="text-sm text-muted">{p.languages.map((l) => lang.of(l) ?? l).join(sep)}</span>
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
