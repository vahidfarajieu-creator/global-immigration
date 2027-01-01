import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatNumber } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import type { Block, Fact, Run } from "@/modules/ai/assistants";

const MARK = { ok: ["check", "bg-success/15 text-success"], todo: ["clock", "bg-gold/20 text-gold-deep"], warn: ["alert", "bg-danger/10 text-danger"], info: ["info", "bg-sky text-ink"] } as const;
/** Facts whose own text says everything, so no label is added. */
const BARE = new Set(["passage"]);

/** Shows what an assistant found: facts from the database first, then any model text, always labelled, then the sources. */
export async function RunView({ run, locale, linkPrefix = true }: { run: Run; locale: Locale; linkPrefix?: boolean }) {
  const t = await getTranslations("assistants");
  const td = await getTranslations("documents");
  const tc = await getTranslations("cases");
  const te = await getTranslations("employer");
  const tq = await getTranslations("eligibility");
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const fill = (p: Fact["p"] = {}) => Object.fromEntries(Object.entries(p).map(([k, v]) => {
    const s = String(v);
    if (k === "type") return [k, td.has(`types.${s}`) ? td(`types.${s}`) : s];
    if (k === "status") return [k, tc.has(`status.${s}`) ? tc(`status.${s}`) : s];
    if (k === "permit") return [k, te.has(`permitTypes.${s}`) ? te(`permitTypes.${s}`) : s];
    if (k === "key") return [k, tq.has(`q.${s}.label`) ? tq(`q.${s}.label`) : s];
    if (k === "country") return [k, /^[A-Z]{2}$/.test(s) ? region.of(s) ?? s : s];
    if (k === "date") return [k, s ? formatDate(`${s}T12:00:00Z`, locale) : ""];
    return [k, typeof v === "number" ? formatNumber(v, locale) : s];
  }));
  const label = (f: Fact) => (t.has(`facts.${f.k}`) ? t(`facts.${f.k}`, fill(f.p)) : "");
  const head = (b: Block) => (b.h.startsWith("=") ? b.h.slice(1) : t(`h.${b.h}`));
  const draft = run.assistant === "professional_drafting" || run.assistant === "translation";
  return (
    <div className="space-y-5">
      {run.text && (
        <div className="rounded-[var(--radius-md)] border border-gold/50 bg-[#fdf9ef] p-5">
          <p className="flex items-center gap-2 text-xs font-semibold text-gold-deep"><Icon name="star" className="h-4 w-4" />{t(`mode.${run.mode}`)}</p>
          <p className="mt-3 whitespace-pre-wrap leading-8" dir="auto">{run.text}</p>
        </div>
      )}
      {!run.text && run.mode !== "facts" && <p role="status" className="rounded-[var(--radius-sm)] bg-sky p-4 text-sm">{t(`mode.${run.mode}`)}</p>}
      {draft && <p className="text-sm text-muted">{t("draftNote")}</p>}
      {run.blocks.map((b, i) => (
        <section key={i} className="rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
          <h3 className="font-bold" dir="auto">{head(b)}</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {b.items.map((f, j) => {
              const l = BARE.has(f.k) ? "" : label(f);
              const body = f.text ? <><span className="whitespace-pre-wrap" dir="auto">{f.text}</span>{l && <span className="block text-xs text-muted">{l}</span>}</> : l;
              return (
                <li key={j} className="flex gap-3 leading-7">
                  <Icon name={MARK[f.tone][0]} className={`mt-0.5 h-6 w-6 shrink-0 rounded-full p-1 ${MARK[f.tone][1]}`} />
                  <div className="min-w-0 flex-1">{f.href && linkPrefix ? <a href={`/${locale}${f.href}`} className="underline underline-offset-4">{body}</a> : body}</div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {run.citations.length > 0 && (
        <section className="rounded-[var(--radius-md)] bg-sky/60 p-5">
          <h3 className="text-sm font-bold">{t("sources")}</h3>
          <ol className="mt-3 list-inside list-decimal space-y-2 text-sm">
            {run.citations.map((c) => <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="text-gold-deep underline underline-offset-4" dir="auto">{c.title}</a> <span className="text-xs text-muted"><bdi>{c.publisher}</bdi> · {t("checkedOn", { date: formatDate(c.verifiedAt, locale) })}</span></li>)}
          </ol>
        </section>
      )}
    </div>
  );
}
