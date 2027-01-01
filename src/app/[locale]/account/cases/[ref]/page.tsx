import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { UploadForm } from "@/components/documents/upload-form";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { CaseError, getMyCase } from "@/modules/cases/service";
import { latestReviews } from "@/modules/documents/service";
import { Hidden, OpsFlash } from "@/components/admin/ui";
import { RunView } from "@/components/assistants/run-view";
import { Button } from "@/components/ui/button";
import { openCaseThreadAction } from "@/lib/server/message-actions";
import { loadRun } from "@/modules/ai/assistants";
import { checkDocumentsAction } from "../../work-actions";
import { formatSize, uploadUi } from "../../doc-ui";

export default async function MyCasePage({ params, searchParams }: { params: Promise<{ locale: Locale; ref: string }>; searchParams: Promise<{ run?: string; error?: string }> }) {
  const { locale, ref } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("cases");
  const data = await asCurrentUser(async (tx) => {
    try {
      const c = await getMyCase(tx, p.userId, decodeURIComponent(ref).toUpperCase());
      const run = sp.run && /^[0-9a-f-]{36}$/i.test(sp.run) ? await loadRun(tx, sp.run, "document_completeness") : null;
      return { c, run, reviews: await latestReviews(tx, c.documents.map((d) => d.id)) };
    } catch (e) {
      if (e instanceof CaseError) return null;
      throw e;
    }
  });
  if (!data) notFound();
  const { c, reviews, run } = data;
  const tm = await getTranslations("msgs");
  const ta = await getTranslations("assistants");
  const back = `account/cases/${c.case.reference}`;
  const ui = await uploadUi();
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const open = c.requests.filter((r) => r.status === "requested" || r.status === "overdue");
  const closed = c.case.status === "closed";
  return (
    <div className="space-y-6">
      <div>
        <a href={`/${locale}/account/cases`} className="text-sm text-gold-deep underline underline-offset-4">{t("backToCases")}</a>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl"><bdi dir="ltr">{c.case.reference}</bdi></h1>
        <p className="mt-2 text-sm text-muted">
          {region.of(c.case.countryIso) ?? c.case.countryIso}{c.route ? ` · ${c.route.officialName}` : ""} · {t("openedOn", { date: formatDate(c.case.openedAt, locale) })}
        </p>
        <p className="mt-3 inline-block rounded-full border border-gold px-4 py-1 text-sm font-medium">{t(`status.${c.case.status}`)}</p>
        <p className="mt-3 max-w-2xl text-xs leading-6 text-muted">{t("noGuarantee")}</p>
      </div>

      <OpsFlash q={{ error: sp.error }} />
      <div className="flex flex-wrap gap-3">
        <form action={openCaseThreadAction}><Hidden locale={locale} back={back} caseId={c.case.id} area="account" /><Button>{tm("openThread")}</Button></form>
        <form action={checkDocumentsAction}><Hidden locale={locale} back={back} caseId={c.case.id} /><Button variant="secondary">{ta("checkDocs")}</Button></form>
      </div>
      {run && <section id="assistant" className="scroll-mt-24 space-y-4"><h2 className="text-lg font-bold">{ta("name.document_completeness")}</h2><RunView run={run} locale={locale} /></section>}

      <Section title={t("requestsTitle")}>
        {open.length === 0 ? <p className="text-sm text-muted">{t("noOpenRequests")}</p> : (
          <ul className="space-y-6">
            {open.map((r) => {
              const rejected = c.documents.find((d) => d.documentType === r.documentType && d.status === "rejected");
              const why = rejected ? reviews.get(rejected.id)?.comments : null;
              return (
                <li key={r.id} className="space-y-3 border-b border-line pb-6 last:border-0 last:pb-0">
                  <p className="font-semibold">{ui.typeLabel(r.documentType)}{r.dueAt && <span className="ms-2 text-sm font-normal text-muted">{t("dueBy", { date: formatDate(r.dueAt, locale) })}</span>}</p>
                  {r.instructions && <p className="whitespace-pre-wrap text-sm leading-7">{r.instructions}</p>}
                  {why && <p className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm">{t("rejectedBecause", { reason: why })}</p>}
                  {!closed && <UploadForm labels={ui.labels} errors={ui.errors} typeLabel={ui.typeLabel} requestId={r.id} fixedType={r.documentType} documentId={rejected?.id} defaultTitle={ui.typeLabel(r.documentType)} />}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {c.tasks.length > 0 && (
        <Section title={t("tasksTitle")}>
          <ul className="divide-y divide-line text-sm">
            {c.tasks.map((k) => (
              <li key={k.id} className="flex flex-wrap justify-between gap-3 py-3">
                <span><span className={k.status === "done" ? "line-through text-muted" : "font-medium"}>{k.title}</span>{k.description && <span className="block text-muted">{k.description}</span>}</span>
                <span className="text-muted">{t(`taskStatus.${k.status}`)}{k.dueAt && ` · ${formatDate(k.dueAt, locale)}`}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {c.deadlines.length > 0 && (
        <Section title={t("deadlinesTitle")}>
          <ul className="divide-y divide-line text-sm">
            {c.deadlines.map((d) => (
              <li key={d.id} className="flex justify-between gap-3 py-3"><span>{d.label}</span><span className={d.metAt ? "text-success" : "font-medium"}>{d.metAt ? t("met") : formatDate(d.dueAt, locale)}</span></li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t("documentsTitle")}>
        {c.documents.length === 0 ? <p className="text-sm text-muted">{t("noDocuments")}</p> : (
          <ul className="divide-y divide-line text-sm">
            {c.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span><span className="font-medium">{d.title}</span> <span className="text-muted">· {ui.typeLabel(d.documentType)} · {formatSize(d.sizeBytes)}</span></span>
                <span className="flex items-center gap-3">
                  <span>{ui.t(`status.${d.status}`)}</span>
                  <a className="text-gold-deep underline underline-offset-4" href={`/${locale}/files/${d.id}`}>{ui.t("download")}</a>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {c.notes.length > 0 && (
        <Section title={t("messagesTitle")}>
          <ul className="space-y-4 text-sm">
            {c.notes.map((n) => <li key={n.id} className="border-s-2 border-gold ps-4"><p className="whitespace-pre-wrap leading-7">{n.body}</p><p className="mt-1 text-xs text-muted">{formatDate(n.createdAt, locale)}</p></li>)}
          </ul>
        </Section>
      )}

      <Section title={t("historyTitle")}>
        <ol className="space-y-2 text-sm">
          {c.history.map((h, i) => <li key={i} className="flex justify-between gap-3"><span>{t(`status.${h.toStatus}`)}</span><span className="text-muted">{formatDate(h.changedAt, locale)}</span></li>)}
        </ol>
      </Section>
    </div>
  );
}
