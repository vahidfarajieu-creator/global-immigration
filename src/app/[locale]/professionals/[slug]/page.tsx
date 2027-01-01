import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Flag } from "@/components/ui/flag";
import { Container, PageHero } from "@/components/content/page-shell";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asPublic } from "@/lib/server/db-context";
import { localisedMetadata } from "@/lib/seo";
import { getPublicProfile } from "@/modules/professionals/service";
import { ActionForm } from "@/components/forms/action-form";
import { currentPrincipal } from "@/lib/server/session";
import { freeSlots } from "@/modules/appointments/service";
import { bookAction } from "../../account/billing-actions";
import { billingErrors } from "../../account/billing-errors";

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
  const lang = new Intl.DisplayNames([LOCALES[locale].intl], { type: "language" });
  const bio = (p.bio ?? {}) as Record<string, string>;
  const text = bio[locale] || bio.fa || bio.en || "";
  const specialisms = (p.specialisms ?? []) as string[];
  const tb = await getTranslations("billing");
  const slots = await asPublic((tx) => freeSlots(tx, p.id));
  const signedIn = !!(await currentPrincipal());
  const slotLabel = (d: Date) => formatDate(d, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran" });
  return (
    <>
      <PageHero eyebrow={t("verified")} media={<span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-white/10 text-2xl font-bold text-gold-light md:h-20 md:w-20">{[...p.name.trim()][0]}</span>} title={p.name} lead={p.verifiedAt ? t("verifiedOn", { date: formatDate(p.verifiedAt, locale) }) : null} />
      <Container className="grid items-start gap-8 py-12 lg:grid-cols-3">
        <div className="space-y-8 rounded-[var(--radius-md)] border border-line bg-paper p-6 shadow-sm md:p-8 lg:col-span-2">
          {text && <p className="whitespace-pre-wrap text-base leading-8">{text}</p>}
          {specialisms.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">{t("specialismsTitle")}</h2>
              <ul className="flex flex-wrap gap-2">{specialisms.map((s) => <li key={s} className="rounded-full bg-sky px-4 py-1.5 text-sm font-medium">{t(`specialisms.${s}`)}</li>)}</ul>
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
        <aside className="space-y-6 rounded-[var(--radius-md)] border border-line bg-paper p-6 text-sm shadow-sm lg:sticky lg:top-24">
          <div>
            <h2 className="mb-2 font-semibold">{t("actsFor")}</h2>
            <ul className="space-y-2">{p.countries.map((c) => <li key={c} className="flex items-center gap-2"><Flag iso={c} className="h-5 w-7 !rounded-[3px]" />{region.of(c) ?? c}</li>)}{p.countries.length === 0 && <li>—</li>}</ul>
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
          <div id="book" className="space-y-3 border-t border-line pt-6">
            <h2 className="font-semibold">{tb("book.title")}</h2>
            {slots.length === 0 ? <p className="text-muted">{tb("book.none")}</p> : !signedIn ? (
              <a href={`/${locale}/login`} className="text-gold-deep underline underline-offset-4">{tb("book.signIn")}</a>
            ) : (
              <ActionForm action={bookAction} submit={tb("book.submit")} errors={await billingErrors()} doneText={tb("book.done")} replace className="grid gap-3">
                <input type="hidden" name="professionalId" value={p.id} />
                <label className="grid gap-1">{tb("book.pick")}
                  <select name="slot" required className="rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2">
                    {slots.slice(0, 60).map((x) => <option key={x.startsAt.toISOString()} value={x.startsAt.toISOString()}>{slotLabel(x.startsAt)}</option>)}
                  </select>
                </label>
                <p className="text-xs text-muted">{tb("book.note")}</p>
              </ActionForm>
            )}
          </div>
          <a href={`/${locale}/contact`} className="flex h-12 items-center justify-center rounded-full border border-ink/30 font-semibold hover:bg-ink hover:text-paper">{t("contactCta")}</a>
        </aside>
      </Container>
    </>
  );
}
