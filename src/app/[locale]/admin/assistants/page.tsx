import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { RunView } from "@/components/assistants/run-view";
import { Button } from "@/components/ui/button";
import { LOCALES, type Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser, asPublic } from "@/lib/server/db-context";
import { loadRun } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
import { listCountries } from "@/modules/intelligence/countries";
import { staffPage } from "../access";
import { researchAction, translateAction } from "../ops-actions";

export default async function StaffAssistantsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; run?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "route:draft", "translation:manage", "ai:use:case:assigned");
  const t = await getTranslations("assistants");
  const run = q.run && /^[0-9a-f-]{36}$/i.test(q.run) ? await asCurrentUser((tx) => loadRun(tx, q.run!)) : null;
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const countries = can(p.roles, "route:draft") ? await asPublic(listCountries) : [];
  const back = "admin/assistants";
  const area = "w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold";
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={t("title")} lead={t("lead")} />
      {run && <section aria-labelledby="result" className="space-y-4"><h2 id="result" className="text-xl font-bold">{t(`name.${run.assistant}`)}</h2><RunView run={run} locale={locale} /></section>}
      {countries.length > 0 && (
        <Section title={t("name.route_research")}>
          <p className="mb-4 text-sm text-muted">{t("about.route_research")}</p>
          <form action={researchAction} className="grid gap-4 md:grid-cols-[220px_1fr_auto] md:items-end">
            <Hidden locale={locale} back={back} />
            <Labeled label={t("country")}><select name="iso" required className={inputClass}>{countries.map((c) => <option key={c.isoCode} value={c.isoCode}>{region.of(c.isoCode) ?? c.isoCode}</option>)}</select></Labeled>
            <Labeled label={t("question")}><input name="question" maxLength={1000} className={inputClass} /></Labeled>
            <Button>{t("run")}</Button>
          </form>
        </Section>
      )}
      <Section title={t("name.translation")}>
        <p className="mb-4 text-sm text-muted">{llmFromEnv() ? t("about.translation") : t("needsModel")}</p>
        {llmFromEnv() && (
          <form action={translateAction} className="space-y-4">
            <Hidden locale={locale} back={back} />
            <Labeled label={t("text")}><textarea name="text" required minLength={2} maxLength={6000} rows={6} dir="auto" className={area} /></Labeled>
            <Labeled label={t("to")} className="max-w-xs"><select name="to" className={inputClass}><option value="en">English</option><option value="fa">فارسی</option></select></Labeled>
            <Button>{t("run")}</Button>
          </form>
        )}
      </Section>
    </div>
  );
}
