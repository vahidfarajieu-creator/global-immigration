import { getTranslations } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Hidden, inputClass, Labeled } from "@/components/admin/ui";
import { RunView } from "@/components/assistants/run-view";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/locales";
import { openCaseThreadAction } from "@/lib/server/message-actions";
import { TEMPLATES, type Run } from "@/modules/ai/assistants";
import { completenessAction, draftAction, summaryAction } from "./tools-actions";

/** Messages and the case assistant, at the top of a case. */
export async function CaseTools({ caseId, locale, run }: { caseId: string; locale: Locale; run: Run | null }) {
  const t = await getTranslations("assistants");
  const tm = await getTranslations("msgs");
  const back = `admin/cases/${caseId}`;
  const base = <Hidden locale={locale} back={back} caseId={caseId} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title={tm("caseThread")}>
        <p className="mb-4 text-sm leading-7 text-muted">{tm("caseThreadLead")}</p>
        <form action={openCaseThreadAction}>{base}<input type="hidden" name="area" value="admin" /><Button size="sm">{tm("openThread")}</Button></form>
      </Section>
      <Section title={t("caseTools")}>
        <div className="flex flex-wrap gap-3">
          <form action={summaryAction}>{base}<Button size="sm">{t("name.case_summary")}</Button></form>
          <form action={completenessAction}>{base}<Button size="sm" variant="secondary">{t("name.document_completeness")}</Button></form>
        </div>
        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-gold-deep">{t("name.professional_drafting")}</summary>
          <form action={draftAction} className="mt-4 grid gap-4 sm:grid-cols-2">
            {base}
            <Labeled label={t("template")}><select name="template" className={inputClass}>{TEMPLATES.map((x) => <option key={x} value={x}>{t(`templates.${x}`)}</option>)}</select></Labeled>
            <Labeled label={t("to")}><select name="letterLocale" defaultValue={locale} className={inputClass}><option value="fa">فارسی</option><option value="en">English</option></select></Labeled>
            <Labeled label={t("notes")} className="sm:col-span-2"><textarea name="notes" maxLength={2000} rows={3} className="w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold" /></Labeled>
            <div><Button size="sm">{t("run")}</Button></div>
          </form>
        </details>
      </Section>
      {run && <section id="assistant" className="scroll-mt-24 space-y-4 lg:col-span-2"><h2 className="text-lg font-bold">{t(`name.${run.assistant}`)}</h2><RunView run={run} locale={locale} linkPrefix={false} /></section>}
    </div>
  );
}
