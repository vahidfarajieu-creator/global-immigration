import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { RunView } from "@/components/assistants/run-view";
import { Button, ButtonLink } from "@/components/ui/button";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import type { TraceItem } from "@/modules/eligibility/engine";
import { getAssessment } from "@/modules/eligibility/service";
import { loadRun } from "@/modules/ai/assistants";
import { getSetting } from "@/modules/platform/settings";
import { explainAction } from "../../actions";
import { asVisitor } from "../../ctx";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const TONE = {
  potentially_meets: { icon: "check", chip: "bg-success/10 text-success", bar: "bg-success" },
  more_information_required: { icon: "info", chip: "bg-gold/15 text-gold-deep", bar: "bg-gold" },
  does_not_appear_to_meet: { icon: "alert", chip: "bg-danger/10 text-danger", bar: "bg-danger" },
} as const;
const MARK = { passed: "bg-success/15 text-success", failed: "bg-danger/15 text-danger", missing: "bg-sky text-muted" } as const;

export default async function ResultPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ run?: string; error?: string }> }) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { a, run, canExplain } = await asVisitor(async (tx) => ({
    a: await getAssessment(tx, id),
    run: sp.run && /^[0-9a-f-]{36}$/i.test(sp.run) ? await loadRun(tx, sp.run, "eligibility_explanation") : null,
    canExplain: !(await getSetting(tx, "public.ai_disabled")).includes("eligibility_explanation"),
  }));
  if (!a) notFound();
  const ta = await getTranslations("assistants");
  const to = await getTranslations("ops");
  const te = await getTranslations("emp");
  const t = await getTranslations("eligibility");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const expl = (ruleId: string) => {
    const m = a.explanations.get(ruleId) ?? {};
    return m[locale] ?? m.en ?? m.fa ?? Object.values(m)[0] ?? "";
  };
  return (
    <>
      <PageHero media={<Flag iso={a.iso} className="h-12 w-16" />} title={t("resultTitle", { country: names.of(a.iso) ?? a.iso })} lead={a.completedAt ? t("resultDate", { date: formatDate(a.completedAt, locale) }) : ""} />
      <Container className="max-w-3xl space-y-8 py-14">
        {a.orgName && <p className="rounded-[var(--radius-sm)] bg-sky p-4 text-sm font-medium">{te("forPerson", { name: a.subjectLabel || "—", org: a.orgName })}</p>}
        <Notice tone="warning" title={t("disclaimerTitle")}>{t("disclaimer")}</Notice>
        {sp.error && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{to(`errors.${sp.error === "rate_limited" || sp.error === "disabled" ? sp.error : "invalid_state"}`)}</p>}
        {a.results.map((r) => {
          const trace = r.trace as TraceItem[];
          return (
            <section key={r.id} className="overflow-hidden rounded-[24px] border border-line bg-paper shadow-sm">
              <div aria-hidden="true" className={`h-1.5 ${TONE[r.outcome].bar}`} />
              <div className="p-6 md:p-8">
                <h2 className="text-xl font-bold">{r.routeName}</h2>
                <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${TONE[r.outcome].chip}`}><Icon name={TONE[r.outcome].icon} className="h-4 w-4" />{t(`outcomes.${r.outcome}`)}</p>
                <ul className="mt-5 space-y-3 text-sm">
                  {trace.map((x) => (
                    <li key={x.ruleId} className="flex gap-3">
                      <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${MARK[x.status]}`}>{x.status === "passed" ? "✓" : x.status === "failed" ? "✕" : "؟"}</span>
                      <span className="leading-7">{expl(x.ruleId) || t(`q.${x.answerKey}.label`)} <span className="text-muted">({t(`status.${x.status}`)}{x.blocking ? "" : ` · ${t("advisory")}`})</span></span>
                    </li>
                  ))}
                </ul>
                {(r.missing as string[]).length > 0 && <p className="mt-4 text-sm text-muted">{t("missingHint")}</p>}
                <p className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
                  <span>{r.verifiedAt ? t("verifiedOn", { date: formatDate(r.verifiedAt, locale) }) : ""}</span>
                  <a className="text-sm font-semibold text-gold-deep underline underline-offset-4" href={`/${locale}/countries/${a.iso.toLowerCase()}/routes/${r.slug}`}>{t("readRoute")}</a>
                </p>
              </div>
            </section>
          );
        })}
        {run ? (
          <section id="explained" className="scroll-mt-24 space-y-4"><h2 className="text-xl font-bold">{ta("explained")}</h2><RunView run={run} locale={locale} /><p className="text-sm text-muted">{ta("notAdvice")}</p></section>
        ) : canExplain && (
          <form action={explainAction}><input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={id} /><Button>{ta("explain")}</Button></form>
        )}
        <div className="flex flex-wrap gap-3">
          <ButtonLink variant="onDark" href={`/${locale}/professionals?country=${a.iso}`}>{t("talkToUs")}</ButtonLink>
          <ButtonLink variant="secondary" href={`/${locale}/eligibility?country=${a.iso}`}>{t("again")}</ButtonLink>
        </div>
      </Container>
    </>
  );
}
