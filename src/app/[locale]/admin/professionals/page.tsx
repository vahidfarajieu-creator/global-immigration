import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { listForReview } from "@/modules/professionals/service";

const FILTERS = ["under_verification", "verified", "suspended", "rejected", "registered", "all"] as const;

export default async function ProfessionalsQueuePage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requirePermission(locale, "professional:verify");
  const t = await getTranslations("professionals");
  const status = (FILTERS as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof FILTERS)[number]) : "under_verification";
  const rows = await asCurrentUser((tx) => listForReview(tx, { userId: p.userId, roles: p.roles }, status));
  const base = `/${locale}/admin/professionals`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("queueTitle")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("queueIntro")}</p>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        {FILTERS.map((f) => <a key={f} href={f === "under_verification" ? base : `${base}?status=${f}`} className={`rounded-full border px-3 py-1 ${status === f ? "border-gold bg-gold/10" : "border-line"}`}>{f === "all" ? t("filterAll") : t(`status.${f}`)}</a>)}
      </div>
      {rows.length === 0 ? <p className="text-muted">{t("queueEmpty")}</p> : (
        <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-paper">
          {rows.map((r) => (
            <li key={r.id}>
              <a href={`${base}/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-gold/5">
                <span><span className="font-semibold">{r.name ?? "—"}</span> <bdi dir="ltr" className="text-sm text-muted">{r.email}</bdi></span>
                <span className="flex items-center gap-3 text-sm">
                  {r.isPublished && <span className="text-success">{t("listed")}</span>}
                  <span className="rounded-full border border-line px-3 py-1">{t(`status.${r.status}`)}</span>
                  <span className="text-muted">{formatDate(r.updatedAt, locale)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
