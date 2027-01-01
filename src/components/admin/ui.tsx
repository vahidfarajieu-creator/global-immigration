import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ACTION_ERRORS } from "@/lib/action-errors";
import { EmptyState } from "@/components/ui/notice";
import { ResultFlash } from "./result-flash";

export const inputClass = "h-11 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-sm focus:border-gold";

export function PageTitle({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {lead && <p className="mt-2 text-sm leading-7 text-muted">{lead}</p>}
      </div>
      {children}
    </div>
  );
}

const TONES = { ok: "bg-success/10 text-success", warn: "bg-danger/10 text-danger", todo: "bg-gold/15 text-gold-deep", info: "bg-sky text-ink" } as const;
export type ChipTone = keyof typeof TONES;
export function Chip({ tone = "info", children }: { tone?: ChipTone; children: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
}

/** A table on wide screens that becomes a list of cards on phones, so nothing needs sideways scrolling. */
export function DataTable({ head, rows, empty }: { head: readonly string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <EmptyState icon="info" title={empty} />;
  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-paper shadow-sm">
      <table className="block w-full text-sm md:table">
        <thead className="hidden bg-sky/60 text-xs text-muted md:table-header-group"><tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 text-start font-semibold">{h}</th>)}</tr></thead>
        <tbody className="block divide-y divide-line md:table-row-group">
          {rows.map((r) => (
            <tr key={r.key} className="block p-4 md:table-row md:p-0">
              {r.cells.map((c, i) => (c === null ? <td key={i} className="hidden md:table-cell" /> : (
                <td key={i} className="flex items-start justify-between gap-4 py-1.5 align-top md:table-cell md:px-4 md:py-3">
                  {head[i] && <span aria-hidden="true" className="shrink-0 text-xs text-muted md:hidden">{head[i]}</span>}
                  <div className="min-w-0 break-words text-end md:text-start">{c}</div>
                </td>
              )))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Labeled({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`grid content-start gap-1.5 text-sm font-medium ${className}`}><span>{label}</span>{children}{hint && <span className="text-xs font-normal leading-5 text-muted">{hint}</span>}</label>;
}

/** Hidden fields every form handled by `perform` needs. */
export function Hidden({ locale, back, ...rest }: { locale: string; back: string } & Record<string, string>) {
  return <>{Object.entries({ locale, back, ...rest }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;
}

/** A link-like row of filters; the current one is marked. */
export function Tabs({ items }: { items: { href: string; label: string; on: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => <a key={i.href} href={i.href} aria-current={i.on ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${i.on ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-gold"}`}>{i.label}</a>)}
    </div>
  );
}

export async function OpsFlash({ q }: { q: { ok?: string; error?: string } }) {
  if (!q.ok && !q.error) return null;
  const t = await getTranslations("ops");
  return <ResultFlash ok={q.ok} error={q.error} errors={Object.fromEntries(ACTION_ERRORS.map((k) => [k, t(`errors.${k}`)]))} savedText={t("saved")} />;
}
