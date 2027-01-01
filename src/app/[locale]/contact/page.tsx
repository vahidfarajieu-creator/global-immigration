import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Markdown } from "@/components/content/markdown";
import { Container, PageHero } from "@/components/content/page-shell";
import { asPublic } from "@/lib/server/db-context";
import { getPublishedCached } from "@/lib/server/cms-pages";
import { listCountries } from "@/modules/intelligence/countries";
import { localisedMetadata } from "@/lib/seo";
import { LOCALES, type Locale } from "@/i18n/locales";
import { ContactForm } from "./contact-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return localisedMetadata(locale, "/contact", { title: t("title"), description: t("lead") });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const intro = await getPublishedCached("page", "contact-intro", locale);
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const countries = (await asPublic(listCountries)).map((c) => ({ iso: c.isoCode, name: names.of(c.isoCode) ?? c.isoCode }));
  return (
    <>
      <PageHero title={t("title")} lead={t("lead")} />
      <Container className="grid gap-10 py-16 lg:grid-cols-[1fr_380px]">
        <Card className="!rounded-[24px] shadow-sm"><ContactForm locale={locale} countries={countries} /></Card>
        <aside className="space-y-4">
          {intro && <Card><Markdown source={intro.markdown} /></Card>}
          {([["clock", "a1"], ["shield", "a2"], ["lock", "a3"]] as const).map(([icon, k]) => (
            <div key={k} className="flex gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
              <Icon name={icon} className="h-11 w-11 shrink-0 rounded-2xl bg-ink p-2.5 text-gold" />
              <div><p className="font-bold">{t(`${k}t`)}</p><p className="mt-1 text-sm leading-7 text-muted">{t(`${k}d`)}</p></div>
            </div>
          ))}
        </aside>
      </Container>
    </>
  );
}
