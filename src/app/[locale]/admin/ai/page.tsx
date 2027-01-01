import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Hidden, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { ASSISTANTS } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
import { getSetting } from "@/modules/platform/settings";
import { staffPage } from "../access";
import { assistantsOnOffAction } from "../ops-actions";

export default async function AiSettingsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "ai:configure");
  const t = await getTranslations("ops");
  const ta = await getTranslations("assistants");
  const off = await asCurrentUser((tx) => getSetting(tx, "public.ai_disabled"));
  const llm = llmFromEnv();
  return (
    <div className="space-y-6">
      <OpsFlash q={q} />
      <PageTitle title={t("ai.title")} lead={t("ai.lead")} />
      <Notice tone={llm ? "info" : "warning"} title={t("ai.model")}><p>{llm ? t("ai.connected", { name: llm.model }) : t("ai.off")}</p>{!llm && <p>{t("ai.offHow")}</p>}<p>{t("ai.consent")}</p></Notice>
      <Section title={ta("title")}>
        <form action={assistantsOnOffAction} className="space-y-5">
          <Hidden locale={locale} back="admin/ai" />
          <ul className="divide-y divide-line">
            {ASSISTANTS.map((a) => <li key={a}><label className="flex cursor-pointer items-start gap-4 py-4"><input type="checkbox" name={a} defaultChecked={!off.includes(a)} className="mt-1 h-5 w-5" /><span><span className="block font-semibold">{ta(`name.${a}`)}</span><span className="block text-sm text-muted">{ta(`about.${a}`)}</span></span></label></li>)}
          </ul>
          <Button>{t("save")}</Button>
        </form>
      </Section>
    </div>
  );
}
