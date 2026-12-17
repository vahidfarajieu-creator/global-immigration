import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asPublic } from "@/lib/server/db-context";
import { localisedMetadata } from "@/lib/seo";
import { getPublicProfile } from "@/modules/professionals/service";

export const dynamic = "force-dynamic";
const SLUG = /^[a-z0-9-]{3,160}$/;

async function load(slug: string) {
  return SLUG.test(slug) ? asPublic((tx) => getPublicProfile(tx, slug)) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await load(slug);
  if (!p) return {};
  const t = await getTranslations({ locale, namespace: "professionals" });
  return localisedMetadata(locale, `/professionals/${slug}`, { title: `${p.name} · ${t("title")}` });
}

export default async function ProfessionalPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = await load(slug);
  if (!p) notFound();
  const t = await getTranslations("professionals");
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const sep = LOCALES[locale].dir === "rtl" ? "، " : ", ";
  const lang = new Intl.DisplayNames([LOCALES[locale].intl], { type: "language" });
  const bio = (p.bio ?? {}) as Record<string, string>;
  const text = bio[locale] || bio.fa || bio.en || "";
  const specialisms = (p.specialisms ?? []) as string[];
  return (
    <>
      <PageHero eyebrow={`✓ ${t("verified")}`} title={p.name} lead={p.verifiedAt ? t("verifiedOn", { date: formatDate(p.verifiedAt, locale) }) : null} />
      <Container className="grid gap-10 py-14 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {text && <p className="whitespace-pre-wrap text-base leading-8">{text}</p>}
          {specialisms.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">{t("specialismsTitle")}</h2>
              <ul className="flex flex-wrap gap-2">{specialisms.map((s) => <li key={s} className="rounded-full border border-line px-3 py-1 text-sm">{t(`specialisms.${s}`)}</li>)}</ul>
            </section>
          )}
          {p.qualifications.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">{t("qualificationsTitle")}</h2>
              <ul className="space-y-2 text-sm">{p.qualifications.map((q, i) => <li key={i}>{q.title} · {q.institution}{q.countryCode && ` · ${region.of(q.countryCode)}`}</li>)}</ul>
            </section>
          )}
          <p className="border-s-2 border-gold ps-4 text-xs leading-6 text-muted">{t("disclaimer")}</p>
        </div>
        <aside className="space-y-6 rounded-[var(--radius-md)] border border-line bg-paper p-6 text-sm">
          <div>
            <h2 className="mb-2 font-semibold">{t("actsFor")}</h2>
            <p>{p.countries.length ? p.countries.map((c) => region.of(c) ?? c).join(sep) : "—"}</p>
          </div>
          {p.registrations.length > 0 && (
            <div>
              <h2 className="mb-2 font-semibold">{t("licencesTitle")}</h2>
              <ul className="space-y-3">
                {p.registrations.map((r, i) => (
                  <li key={i}>
                    <span className="block">{r.regulatorName} ({region.of(r.countryCode) ?? r.countryCode})</span>
                    <bdi dir="ltr" className="font-mono">{r.registrationNumber}</bdi>
                    {r.publicRegisterUrl && <a href={r.publicRegisterUrl} rel="noopener noreferrer nofollow" target="_blank" className="block text-gold-deep underline underline-offset-4">{t("checkRegister")}</a>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.languages.length > 0 && (
            <div>
              <h2 className="mb-2 font-semibold">{t("languagesTitle")}</h2>
              <ul>{p.languages.map((l) => <li key={l.code}>{lang.of(l.code) ?? l.code} · {t(`proficiency.${l.proficiency}`)}</li>)}</ul>
            </div>
          )}
          <a href={`/${locale}/contact`} className="block rounded-[var(--radius-sm)] bg-ink px-4 py-3 text-center font-medium text-paper hover:bg-charcoal">{t("contactCta")}</a>
        </aside>
      </Container>
    </>
  );
}
