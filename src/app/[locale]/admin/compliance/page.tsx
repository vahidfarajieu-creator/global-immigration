import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, DataTable, Hidden, inputClass, Labeled, OpsFlash, PageTitle, Tabs, type ChipTone } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import * as reg from "@/modules/compliance/registry";
import { staffPage } from "../access";
import * as act from "../ops-actions";

const TABS = ["incidents", "holds", "retention", "reviews"] as const;
const area = "w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold";
const SEV: Record<string, ChipTone> = { low: "info", medium: "todo", high: "warn", critical: "warn" };
const OUT: Record<string, ChipTone> = { passed: "ok", action_needed: "todo", failed: "warn" };
type Step = { at: string; status: string; note?: string };

export default async function CompliancePage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; tab?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "compliance:manage");
  const t = await getTranslations("ops");
  const { incidents, holds, retention, reviews } = await asCurrentUser(async (tx) => ({ incidents: await reg.listIncidents(tx), holds: await reg.listHolds(tx), retention: await reg.listRetention(tx), reviews: await reg.listReviews(tx) }));
  const back = "admin/compliance";
  const c = (k: string) => t(`compliance.${k}`);
  const when = (d: Date | string) => formatDate(d, locale, { dateStyle: "medium", timeStyle: "short" });
  const open = incidents.filter((i) => i.status !== "closed");
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={c("title")} lead={c("lead")} />
      <Tabs items={TABS.map((k) => ({ href: `#${k}`, label: c(`tab.${k}`), on: false }))} />

      <section id="incidents" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-bold">{c("tab.incidents")}</h2>
        {incidents.length === 0 && <p className="text-sm text-muted">{t("none")}</p>}
        {[...open, ...incidents.filter((i) => i.status === "closed")].map((i) => {
          const next = reg.INCIDENT_STATUSES.slice(reg.INCIDENT_STATUSES.indexOf(i.status));
          const due = new Date(i.detectedAt.getTime() + reg.NOTIFY_HOURS * 3_600_000);
          return (
            <article key={i.id} className="space-y-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold" dir="auto">{i.title}</h3><span className="flex gap-2"><Chip tone={SEV[i.severity]}>{c(`sev.${i.severity}`)}</Chip><Chip tone={i.status === "open" ? "warn" : i.status === "closed" ? "info" : "todo"}>{c(`state.${i.status}`)}</Chip></span></div>
              <p className="whitespace-pre-wrap text-sm leading-7" dir="auto">{i.description}</p>
              <p className="text-xs text-muted">{c("detectedAt")}: {when(i.detectedAt)}</p>
              {i.personalDataAffected && i.status !== "closed" && <p className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{c("personalData")}. {t("compliance.clock", { date: when(due) })}</p>}
              <details className="text-sm"><summary className="cursor-pointer font-semibold text-gold-deep">{c("timeline")}</summary><ol className="mt-3 space-y-2">{(i.timeline as Step[]).map((s, n) => <li key={n} className="border-s-2 border-line ps-3"><span className="text-xs text-muted">{when(s.at)} · {c(`state.${s.status}`)}</span><span className="block" dir="auto">{s.note ?? c("opened")}</span></li>)}</ol></details>
              {i.status !== "closed" && (
                <form action={act.updateIncidentAction} className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[180px_1fr_auto] sm:items-end">
                  <Hidden locale={locale} back={back} id={i.id} />
                  <Labeled label={t("status")}><select name="status" defaultValue={i.status} className={inputClass}>{next.map((s) => <option key={s} value={s}>{c(`state.${s}`)}</option>)}</select></Labeled>
                  <Labeled label={t("note")}><input name="note" required minLength={2} maxLength={2000} className={inputClass} /></Labeled>
                  <Button>{c("update")}</Button>
                </form>
              )}
            </article>
          );
        })}
        <Section title={c("newIncident")}>
          <form action={act.openIncidentAction} className="grid gap-4 md:grid-cols-2">
            <Hidden locale={locale} back={back} />
            <Labeled label={c("incidentTitle")} className="md:col-span-2"><input name="title" required minLength={3} maxLength={200} className={inputClass} /></Labeled>
            <Labeled label={c("severity")}><select name="severity" defaultValue="medium" className={inputClass}>{reg.SEVERITIES.map((s) => <option key={s} value={s}>{c(`sev.${s}`)}</option>)}</select></Labeled>
            <Labeled label={c("detectedAt")}><input type="datetime-local" name="detectedAt" dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={c("description")} className="md:col-span-2"><textarea name="description" required minLength={5} maxLength={8000} rows={4} className={area} /></Labeled>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="personalData" /> {c("personalData")}</label>
            <div className="md:col-span-2"><Button>{c("newIncident")}</Button></div>
          </form>
        </Section>
      </section>

      <section id="holds" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-bold">{c("tab.holds")}</h2><p className="text-sm text-muted">{c("holdsLead")}</p>
        <DataTable empty={t("none")} head={[t("person"), t("reason"), c("by"), t("status"), ""]} rows={holds.map((h) => ({ key: h.id, cells: [
          <bdi key="p" dir="ltr">{h.subject ?? "—"}</bdi>, h.reason, <span key="b" className="text-xs"><bdi dir="ltr">{h.placedBy ?? "—"}</bdi><span className="block text-muted">{when(h.createdAt)}</span></span>, <Chip key="s" tone={h.releasedAt ? "info" : "todo"}>{h.releasedAt ? c("released") : c("active")}</Chip>,
          h.releasedAt ? null : <form key="a" action={act.releaseHoldAction} className="flex justify-end"><Hidden locale={locale} back={back} id={h.id} /><Button size="sm" variant="secondary">{c("release")}</Button></form>,
        ] }))} />
        <form action={act.placeHoldAction} className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <Hidden locale={locale} back={back} />
          <Labeled label={c("email")}><input type="email" name="email" required dir="ltr" className={inputClass} /></Labeled>
          <Labeled label={t("reason")}><input name="reason" required minLength={5} maxLength={2000} className={inputClass} /></Labeled>
          <Button>{c("place")}</Button>
        </form>
      </section>

      <section id="retention" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-bold">{c("tab.retention")}</h2><p className="text-sm text-muted">{c("retentionLead")}</p>
        <DataTable empty={t("none")} head={[c("entity"), c("days"), c("basis")]} rows={retention.map((r) => ({ key: r.entityType, cells: [t.has(`compliance.entities.${r.entityType}`) ? c(`entities.${r.entityType}`) : r.entityType, t("compliance.daysN", { n: formatNumber(r.retentionDays, locale) }), r.legalBasis] }))} />
        <form action={act.retentionAction} className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm sm:grid-cols-[1fr_120px_2fr_auto] sm:items-end">
          <Hidden locale={locale} back={back} />
          <Labeled label={c("entity")}><select name="entityType" className={inputClass}>{reg.RETENTION_ENTITIES.map((e) => <option key={e} value={e}>{c(`entities.${e}`)}</option>)}</select></Labeled>
          <Labeled label={c("days")}><input name="days" required inputMode="numeric" dir="ltr" defaultValue="365" className={inputClass} /></Labeled>
          <Labeled label={c("basis")}><input name="legalBasis" required minLength={3} maxLength={1000} className={inputClass} /></Labeled>
          <Button>{t("save")}</Button>
        </form>
      </section>

      <section id="reviews" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-bold">{c("tab.reviews")}</h2>
        <DataTable empty={t("none")} head={[c("subject"), c("findings"), c("outcome"), c("next"), t("date")]} rows={reviews.map((r) => ({ key: r.id, cells: [c(`subjects.${r.subjectType}`), r.findings, <Chip key="o" tone={OUT[r.outcome]}>{c(`outcomes.${r.outcome}`)}</Chip>, r.nextReviewDue ? formatDate(r.nextReviewDue, locale, { dateStyle: "medium" }) : "—", <span key="d" className="text-xs">{when(r.createdAt)}<bdi className="block text-muted" dir="ltr">{r.reviewer}</bdi></span>] }))} />
        <Section title={c("newReview")}>
          <form action={act.complianceReviewAction} className="grid gap-4 md:grid-cols-3">
            <Hidden locale={locale} back={back} />
            <Labeled label={c("subject")}><select name="subjectType" className={inputClass}>{reg.REVIEW_SUBJECTS.map((e) => <option key={e} value={e}>{c(`subjects.${e}`)}</option>)}</select></Labeled>
            <Labeled label={c("outcome")}><select name="outcome" className={inputClass}>{reg.REVIEW_OUTCOMES.map((e) => <option key={e} value={e}>{c(`outcomes.${e}`)}</option>)}</select></Labeled>
            <Labeled label={c("next")}><input type="date" name="nextReviewDue" dir="ltr" className={inputClass} /></Labeled>
            <Labeled label={c("findings")} className="md:col-span-3"><textarea name="findings" required minLength={3} maxLength={4000} rows={3} className={area} /></Labeled>
            <div><Button>{c("newReview")}</Button></div>
          </form>
        </Section>
      </section>
    </div>
  );
}
