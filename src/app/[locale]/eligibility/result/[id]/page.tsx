import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import type { TraceItem } from "@/modules/eligibility/engine";
import { getAssessment } from "@/modules/eligibility/service";
import { asVisitor } from "../../ctx";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const TONE = { potentially_meets: "border-success text-success", more_information_required: "border-gold text-gold-deep", does_not_appear_to_meet: "border-danger text-danger" } as const;

export default async function ResultPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const a = await asVisitor((tx) => getAssessment(tx, id));
  if (!a) notFound();
  const t = await getTranslations("eligibility");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const expl = (ruleId: string) => {
    const m = a.explanations.get(ruleId) ?? {};
    return m[locale] ?? m.en ?? m.fa ?? Object.values(m)[0] ?? "";
  };
  return (
    <>
      <PageHero title={t("resultTitle", { country: names.of(a.iso) ?? a.iso })} lead={a.completedAt ? t("resultDate", { date: formatDate(a.completedAt, locale) }) : ""} />
      <Container className="max-w-3xl space-y-8 py-14">
        <Notice tone="warning" title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
        {a.results.map((r) => {
          const trace = r.trace as TraceItem[];
          return (
            <section key={r.id} className={`border-s-4 bg-surface p-5 ${TONE[r.outcome]}`}>
              <h2 className="text-lg font-semibold text-ink">{r.routeName}</h2>
              <p className="mt-1 font-medium">{t(`outcomes.${r.outcome}`)}</p>
              <ul className="mt-4 space-y-2 text-sm text-ink">
                {trace.map((x) => (
                  <li key={x.ruleId} className="flex gap-2">
                    <span aria-hidden>{x.status === "passed" ? "✓" : x.status === "failed" ? "✗" : "?"}</span>
                    <span>{expl(x.ruleId) || t(`q.${x.answerKey}.label`)} <span className="text-muted">({t(`status.${x.status}`)}{x.blocking ? "" : ` · ${t("advisory")}`})</span></span>
                  </li>
                ))}
              </ul>
              {(r.missing as string[]).length > 0 && <p className="mt-3 text-sm text-muted">{t("missingHint")}</p>}
              <p className="mt-3 text-xs text-muted">{r.verifiedAt ? t("verifiedOn", { date: formatDate(r.verifiedAt, locale) }) : ""} · <a className="underline" href={`/${locale}/countries/${a.iso.toLowerCase()}/routes/${r.slug}`}>{t("readRoute")}</a></p>
            </section>
          );
        })}
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/${locale}/contact`}>{t("talkToUs")}</ButtonLink>
          <ButtonLink variant="secondary" href={`/${locale}/eligibility?country=${a.iso}`}>{t("again")}</ButtonLink>
        </div>
      </Container>
    </>
  );
}
