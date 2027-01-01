import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { localisedMetadata } from "@/lib/seo";
import { llmFromEnv } from "@/modules/ai/llm";
import { conversationView } from "@/modules/ai/service";
import { asVisitor } from "../eligibility/ctx";
import { askAction, feedbackAction } from "./actions";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "assistant" });
  return { ...localisedMetadata(locale, "/assistant", { title: t("title") }), robots: { index: true, follow: true } };
}

export default async function AssistantPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ c?: string; error?: string; thanks?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("assistant");
  const tr = await getTranslations("intel");
  const conv = q.c && UUID.test(q.c) ? q.c : null;
  const view = conv ? await asVisitor((tx) => conversationView(tx, conv)) : null;
  const generative = !!llmFromEnv();
  const err = q.error && ["invalid_input", "rate_limited", "forbidden"].includes(q.error) ? q.error : null;
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="max-w-3xl space-y-8 py-12">
        <p className="border-s-2 border-gold ps-4 text-xs leading-6 text-muted">{t("disclaimer")}{!generative && ` ${t("sourcesOnlyNote")}`}</p>
        {view && (
          <ol className="space-y-6">
            {view.map((m) => (
              <li key={m.id} className={m.role === "user" ? "rounded-[var(--radius-md)] bg-sand/50 p-4" : "space-y-3 rounded-[var(--radius-md)] border border-line p-4"}>
                {m.role === "user" ? <p className="whitespace-pre-wrap font-medium" dir="auto">{m.text}</p> : (
                  <>
                    {m.mode === "generated" && <p className="whitespace-pre-wrap leading-8" dir="auto">{m.text}</p>}
                    {m.mode === "sources_only" && <p className="text-sm">{t("sourcesOnly")}</p>}
                    {m.mode === "no_sources" && <p className="text-sm">{t("noSources")} <a className="text-gold-deep underline" href={`/${locale}/contact`}>{t("contact")}</a></p>}
                    {m.mode === "refused" && <p className="text-sm">{t("refused")}</p>}
                    {m.sections.length > 0 && (
                      <ul className="space-y-1 text-sm">
                        {m.sections.map((s) => <li key={`${s.iso}${s.slug}${s.section}`}><a className="text-gold-deep underline underline-offset-4" href={`/${locale}/countries/${s.iso.toLowerCase()}/routes/${s.slug}#${s.section}`}>{s.routeName} · {tr.has(`sections.${s.section}`) ? tr(`sections.${s.section}`) : s.section}</a></li>)}
                      </ul>
                    )}
                    {m.sources.length > 0 && (
                      <div className="text-xs text-muted">
                        <p className="mb-1 font-semibold">{t("sources")}</p>
                        <ol className="list-decimal space-y-1 ps-5">
                          {m.sources.map((s) => <li key={s.url}><a href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="underline" dir="ltr">{s.title}</a> · {s.publisher} · {t("checked", { date: formatDate(s.verifiedAt, locale) })}</li>)}
                        </ol>
                      </div>
                    )}
                    {(m.mode === "generated" || m.mode === "sources_only") && (
                      <form action={feedbackAction} className="flex gap-2 text-xs">
                        <input type="hidden" name="locale" value={locale} /><input type="hidden" name="c" value={conv ?? ""} /><input type="hidden" name="m" value={m.id} />
                        <span className="self-center text-muted">{t("helpful")}</span>
                        <button name="rating" value="up" className="rounded border border-line px-2 py-1">👍</button>
                        <button name="rating" value="down" className="rounded border border-line px-2 py-1">👎</button>
                      </form>
                    )}
                  </>
                )}
              </li>
            ))}
          </ol>
        )}
        {q.thanks && <p role="status" className="text-sm text-muted">{t("thanks")}</p>}
        {err && <p role="alert" className="border-s-2 border-danger bg-danger/5 p-3 text-sm text-danger">{t(`errors.${err}`)}</p>}
        <form id="end" action={askAction} className="grid gap-3">
          <input type="hidden" name="locale" value={locale} />
          {conv && <input type="hidden" name="c" value={conv} />}
          <label className="grid gap-2 font-medium">{t("ask")}
            <textarea name="q" required minLength={3} maxLength={1000} rows={3} dir="auto" placeholder={t("placeholder")} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 font-normal" />
          </label>
          <div><Button type="submit">{t("send")}</Button></div>
        </form>
      </Container>
    </>
  );
}
