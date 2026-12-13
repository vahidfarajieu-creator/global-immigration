import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Eyebrow, GoldRule, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { COUNTRY_SEED } from "@/data/countries.seed";
import { LOCALES, type Locale } from "@/i18n/locales";

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tv = await getTranslations("verification");
  const tr = await getTranslations("regions");
  const regionNames = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const regions = [...new Set(COUNTRY_SEED.map((c) => c.region))];

  return (
    <>
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-32">
          <Eyebrow className="animate-rise text-gold">{t("eyebrow")}</Eyebrow>
          <Heading as="h1" className="animate-rise mt-6 max-w-4xl [animation-delay:80ms]">{t("title")}</Heading>
          <GoldRule className="mt-8" />
          <p className="animate-rise mt-8 max-w-2xl text-lg text-white/75 [animation-delay:160ms]">{t("lead")}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <Heading>{t("principlesTitle")}</Heading>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {(["1", "2", "3"] as const).map((n) => (
            <Card key={n}>
              <GoldRule className="mb-6 w-10" />
              <Heading as="h3">{t(`p${n}t`)}</Heading>
              <p className="mt-3 text-muted">{t(`p${n}d`)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
          <Heading>{t("destinations")}</Heading>
          <p className="mt-4 max-w-2xl text-muted">{t("destinationsNote")}</p>
          <div className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {regions.map((r) => (
              <div key={r}>
                <Eyebrow>{tr(r)}</Eyebrow>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {COUNTRY_SEED.filter((c) => c.region === r).map((c) => (
                    <li key={c.iso} className="flex items-center justify-between gap-3 py-3">
                      <span>{regionNames.of(c.iso)}</span>
                      <VerificationBadge state="unverified" label={tv("unverified")} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-16 md:px-8">
        <Notice tone="warning" title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
      </section>
    </>
  );
}
