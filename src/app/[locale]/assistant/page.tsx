import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, PageHero } from "@/components/content/page-shell";
import { Button } from "@/components/ui/button";
import { Flag } from "@/components/ui/flag";
import { Icon } from "@/components/ui/icon";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { localisedMetadata } from "@/lib/seo";
import { llmFromEnv } from "@/modules/ai/llm";
import { conversationView } from "@/modules/ai/service";
import { asVisitor } from "../eligibility/ctx";
import { askAction, feedbackAction } from "./actions";

export const dynamic = "force-dynamic";
const bot = "max-w-[92%] rounded-2xl rounded-es-sm bg-sky/60 px-4 py-3 leading-7";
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
      <Container className="max-w-3xl py-10">
        <div className="overflow-hidden rounded-[24px] border border-line bg-paper shadow-lg shadow-ink/5">
          <div className="flex items-center gap-3 border-b border-line bg-sky/60 px-5 py-4">
            <Icon name="chat" className="h-10 w-10 rounded-full bg-ink p-2.5 text-gold" />
            <div><p className="font-bold">{t("botName")}</p><p className="text-xs text-muted">{t("botStatus")}</p></div>
          </div>
          <div className="space-y-5 px-4 py-6 md:px-6">
            {!view && (
              <div className="space-y-5">
                <p className={bot}>{t("hello")}</p>
                <div>
                  <p className="mb-2 text-xs font-semibold text-muted">{t("tryThese")}</p>
                  <div className="flex flex-wrap gap-2">
                    {(["x1", "x2", "x3"] as const).map((k) => (
                      <form key={k} action={askAction}>
                        <input type="hidden" name="locale" value={locale} /><input type="hidden" name="q" value={t(k)} />
                        <button className="rounded-full border border-gold/50 px-4 py-2 text-start text-sm font-medium hover:bg-[#fdf9ef]">{t(k)}</button>
                      </form>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {view && (
              <ol className="space-y-5">
                {view.map((m) => (
                  <li key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                    {m.role === "user" ? <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-ee-sm bg-ink px-4 py-3 leading-7 text-paper" dir="auto">{m.text}</p> : (
                      <div className={`${bot} space-y-3`}>
                        {m.mode === "generated" && <p className="whitespace-pre-wrap leading-8" dir="auto">{m.text}</p>}
                        {m.mode === "sources_only" && <p>{t("sourcesOnly")}</p>}
                        {m.mode === "no_sources" && <p>{t("noSources")} <a className="font-semibold text-gold-deep underline underline-offset-4" href={`/${locale}/contact`}>{t("contact")}</a></p>}
                        {m.mode === "refused" && <p>{t("refused")}</p>}
                        {m.sections.length > 0 && (
                          <ul className="grid gap-2">
                            {m.sections.map((x) => (
                              <li key={`${x.iso}${x.slug}${x.section}`}>
                                <a className="flex items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-medium hover:border-gold" href={`/${locale}/countries/${x.iso.toLowerCase()}/routes/${x.slug}#${x.section}`}><Flag iso={x.iso} className="h-5 w-7 !rounded-[3px]" />{x.routeName} · {tr.has(`sections.${x.section}`) ? tr(`sections.${x.section}`) : x.section}</a>
                              </li>
                            ))}
                          </ul>
                        )}
                        {m.sources.length > 0 && (
                          <div className="border-t border-line pt-3 text-xs text-muted">
                            <p className="mb-1 font-semibold">{t("sources")}</p>
                            <ol className="list-decimal space-y-1 ps-5">
                              {m.sources.map((x) => <li key={x.url}><a href={x.url} rel="noopener noreferrer nofollow" target="_blank" className="underline" dir="ltr">{x.title}</a> · {x.publisher} · {t("checked", { date: formatDate(x.verifiedAt, locale) })}</li>)}
                            </ol>
                          </div>
                        )}
                        {(m.mode === "generated" || m.mode === "sources_only") && (
                          <form action={feedbackAction} className="flex items-center gap-2 text-xs">
                            <input type="hidden" name="locale" value={locale} /><input type="hidden" name="c" value={conv ?? ""} /><input type="hidden" name="m" value={m.id} />
                            <span className="text-muted">{t("helpful")}</span>
                            <button name="rating" value="up" className="rounded-full border border-line bg-paper px-3 py-1 hover:border-gold">{t("yes")}</button>
                            <button name="rating" value="down" className="rounded-full border border-line bg-paper px-3 py-1 hover:border-gold">{t("no")}</button>
                          </form>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {q.thanks && <p role="status" className="text-sm text-success">{t("thanks")}</p>}
            {err && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t(`errors.${err}`)}</p>}
          </div>
          <form id="end" action={askAction} className="flex items-end gap-3 border-t border-line p-4">
            <input type="hidden" name="locale" value={locale} />
            {conv && <input type="hidden" name="c" value={conv} />}
            <label className="min-w-0 flex-1"><span className="sr-only">{t("ask")}</span>
              <textarea name="q" required minLength={3} maxLength={1000} rows={2} dir="auto" placeholder={t("placeholder")} className="block w-full resize-none rounded-2xl border border-line bg-warm px-4 py-3 outline-none focus:border-gold" />
            </label>
            <Button type="submit" variant="onDark" className="h-12">{t("send")}</Button>
          </form>
        </div>
        <p className="mt-5 flex gap-2 text-xs leading-6 text-muted"><Icon name="info" className="mt-1 h-4 w-4 shrink-0" />{t("disclaimer")}{!generative && ` ${t("sourcesOnlyNote")}`}</p>
      </Container>
    </>
  );
}
