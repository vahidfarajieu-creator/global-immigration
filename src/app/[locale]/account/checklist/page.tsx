import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { RunView } from "@/components/assistants/run-view";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/notice";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { checklistRoutes, loadRun } from "@/modules/ai/assistants";
import { checklistAction } from "../work-actions";

export default async function ChecklistPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ run?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await requireUser(locale);
  const t = await getTranslations("assistants");
  const th = await getTranslations("home");
  const { routes, run } = await asCurrentUser(async (tx) => ({ routes: await checklistRoutes(tx), run: q.run && /^[0-9a-f-]{36}$/i.test(q.run) ? await loadRun(tx, q.run, "document_checklist") : null }));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const isos = [...new Set(routes.map((r) => r.iso))];
  return (
    <div className="space-y-8">
      <OpsFlash q={{ error: q.error }} />
      <PageTitle title={t("name.document_checklist")} lead={t("checklistLead")} />
      {routes.length === 0 ? <EmptyState icon="check" title={t("noRoutes")} action={<ButtonLink href={`/${locale}/countries`}>{th("ctaCountries")}</ButtonLink>} /> : (
        <Section title={t("route")}>
          <form action={checklistAction} className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <Hidden locale={locale} back="account/checklist" />
            <Labeled label={t("route")}><select name="routeId" required defaultValue="" className={inputClass}><option value="">—</option>{isos.map((iso) => <optgroup key={iso} label={region.of(iso) ?? iso}>{routes.filter((r) => r.iso === iso).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>)}</select></Labeled>
            <Button>{t("run")}</Button>
          </form>
        </Section>
      )}
      {run && <section className="space-y-4"><RunView run={run} locale={locale} /><p className="text-sm text-muted">{t("notAdvice")}</p></section>}
    </div>
  );
}
