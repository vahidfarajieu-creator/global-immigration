import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { dbMessages } from "@/i18n/base-messages";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { flatten, listTranslations } from "@/modules/platform/translations";
import { staffPage } from "../access";
import { removeTextAction, saveTextAction } from "../ops-actions";

const MAX = 30;
export default async function TranslationsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; q?: string; lang?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "translation:manage");
  const t = await getTranslations("ops");
  const lang = sp.lang === "en" ? "en" as const : "fa" as const;
  const q = sp.q?.trim().slice(0, 120) ?? "";
  const saved = await asCurrentUser((tx) => listTranslations(tx));
  const now = new Map(saved.filter((s) => s.locale === lang).map((s) => [`${s.namespace}.${s.key}`, s.value]));
  const hits = q.length < 2 ? [] : Object.entries(flatten(await dbMessages(lang))).filter(([k, v]) => k === q || (now.get(k) ?? v).toLowerCase().includes(q.toLowerCase()) || v.toLowerCase().includes(q.toLowerCase()));
  const dir = lang === "fa" ? "rtl" : "ltr";
  const back = "admin/translations";
  return (
    <div className="space-y-8">
      <OpsFlash q={sp} />
      <PageTitle title={t("texts.title")} lead={t("texts.lead")} />
      <form method="get" className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm sm:grid-cols-[1fr_160px_auto] sm:items-end">
        <Labeled label={t("texts.find")}><input name="q" defaultValue={q} minLength={2} dir="auto" className={inputClass} /></Labeled>
        <Labeled label={t("texts.lang")}><select name="lang" defaultValue={lang} className={inputClass}><option value="fa">{t("texts.fa")}</option><option value="en">{t("texts.en")}</option></select></Labeled>
        <Button>{t("search")}</Button>
      </form>
      {q.length >= 2 && (
        <section className="space-y-4">
          <p className="text-sm text-muted">{t("texts.results", { n: formatNumber(hits.length, locale) })}{hits.length > MAX && ` · ${t("texts.tooMany")}`}</p>
          {hits.slice(0, MAX).map(([k, v]) => (
            <form key={k} action={saveTextAction} className="space-y-3 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
              <Hidden locale={locale} back={back} textLocale={lang} /><input type="hidden" name="key" value={k} />
              <p className="font-mono text-xs text-muted" dir="ltr">{k}</p>
              <p className="text-sm leading-7" dir={dir}>{v}</p>
              <Labeled label={t("texts.new")} hint={/\{/.test(v) ? t("texts.keep") : undefined}><textarea name="value" required maxLength={5000} rows={v.length > 120 ? 4 : 2} dir={dir} defaultValue={now.get(k) ?? v} className="w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 leading-7 focus:border-gold" /></Labeled>
              <Button size="sm">{t("save")}</Button>
            </form>
          ))}
        </section>
      )}
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t("texts.changed")}</h2>
        <DataTable empty={t("none")} head={[t("texts.lang"), t("texts.new"), ""]} rows={saved.map((s) => ({ key: s.id, cells: [t(`texts.${s.locale as "fa"}`), <span key="v"><span dir="auto">{s.value}</span><span className="block font-mono text-xs text-muted" dir="ltr">{s.namespace}.{s.key}</span></span>, <form key="a" action={removeTextAction} className="flex justify-end"><Hidden locale={locale} back={back} id={s.id} /><Button size="sm" variant="secondary">{t("texts.reset")}</Button></form>] }))} />
      </section>
    </div>
  );
}
