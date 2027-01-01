import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { assignableStaff, CaseError, getCaseForStaff, PRIORITIES, TASK_STATUSES, TRANSITIONS } from "@/modules/cases/service";
import { DOCUMENT_TYPES, latestReviews } from "@/modules/documents/service";
import { formatSize } from "../../../account/doc-ui";
import * as act from "../../case-actions";
import { ACTION_ERRORS } from "@/lib/action-errors";
import { loadRun } from "@/modules/ai/assistants";
import { caseErrors, requireCaseStaff } from "../access";
import { CaseTools } from "../tools";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function CaseDetailPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ ok?: string; error?: string; run?: string }> }) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requireCaseStaff(locale);
  if (!UUID.test(id)) notFound();
  const t = await getTranslations("cases");
  const td = await getTranslations("documents");
  const tp = await getTranslations("people");
  const to = await getTranslations("ops");
  const manager = can(p.roles, "case:assign");
  const data = await asCurrentUser(async (tx) => {
    try {
      const c = await getCaseForStaff(tx, id);
      const run = sp.run && UUID.test(sp.run) ? await loadRun(tx, sp.run) : null;
      return { c, run, staff: manager ? await assignableStaff(tx) : [], reviews: await latestReviews(tx, c.documents.map((d) => d.id)) };
    } catch (e) {
      if (e instanceof CaseError) return null;
      throw e;
    }
  });
  if (!data) notFound();
  const { c, staff, reviews, run } = data;
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const back = `/${locale}/admin/cases/${id}`;
  const closed = c.case.status === "closed";
  const H = () => <><input type="hidden" name="back" value={back} /><input type="hidden" name="caseId" value={id} /></>;
  const assignedIds = new Set(c.assignments.map((a) => a.userId));
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={{ ...Object.fromEntries(ACTION_ERRORS.map((k) => [k, to(`errors.${k}`)])), ...(await caseErrors()), ...Object.fromEntries(["reason_required", "request_closed", "not_found"].map((k) => [k, td(`errors.${k}`)])) }} savedText={tp("saved")} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <a href={`/${locale}/admin/cases`} className="text-sm text-gold-deep underline underline-offset-4">{t("backToCases")}</a>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl"><bdi dir="ltr">{c.case.reference}</bdi></h1>
          <p className="mt-2 text-sm text-muted">
            {c.client?.name ?? ""} <bdi dir="ltr">{c.client?.email}</bdi> · {region.of(c.countryIso) ?? c.countryIso}{c.route ? ` · ${c.route.officialName}` : ""} · {t("openedOn", { date: formatDate(c.case.openedAt, locale) })}
          </p>
        </div>
        <div className="text-end">
          <p className="inline-block rounded-full border border-gold px-4 py-1 text-sm font-medium">{t(`status.${c.case.status}`)}</p>
          <p className="mt-2 text-sm text-muted">{t("priority")}: {t(`priorities.${c.case.priority}`)}</p>
        </div>
      </div>

      <CaseTools caseId={id} locale={locale} run={run} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("statusTitle")}>
          {closed ? <p className="text-sm text-muted">{t("closedNote")}</p> : (
            <form action={act.statusAction} className="space-y-3">
              <H />
              <Select label={t("moveTo")} name="status" required defaultValue="">
                <option value="">{t("choose")}</option>
                {TRANSITIONS[c.case.status].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
              </Select>
              <TextArea label={t("reason")} hint={t("reasonHint")} name="reason" rows={2} maxLength={2000} />
              <Button size="sm">{t("moveSubmit")}</Button>
            </form>
          )}
          {!closed && (
            <form action={act.priorityAction} className="mt-5 flex items-end gap-3 border-t border-line pt-4">
              <H />
              <Select label={t("priority")} name="priority" defaultValue={c.case.priority}>
                {PRIORITIES.map((x) => <option key={x} value={x}>{t(`priorities.${x}`)}</option>)}
              </Select>
              <Button size="sm" variant="secondary">{t("save")}</Button>
            </form>
          )}
          <ol className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            {c.history.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-3">
                <span>{h.fromStatus ? `${t(`status.${h.fromStatus}`)} ← ` : ""}{t(`status.${h.toStatus}`)}{h.reason && h.reason !== "opened" && <span className="block text-muted">{h.reason}</span>}</span>
                <span className="text-muted">{formatDate(h.changedAt, locale, { dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section title={t("teamTitle")}>
          {c.assignments.length === 0 ? <p className="text-sm text-muted">{t("noTeam")}</p> : (
            <ul className="divide-y divide-line text-sm">
              {c.assignments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span><bdi dir="ltr">{a.email}</bdi> <span className="text-muted">· {t(`assignRoles.${a.role}`)}</span></span>
                  {manager && <form action={act.unassignAction}><H /><input type="hidden" name="assignmentId" value={a.id} /><button className="text-xs text-danger underline">{t("unassign")}</button></form>}
                </li>
              ))}
            </ul>
          )}
          {manager && !closed && (
            <form action={act.assignAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <H />
              <Select label={t("assignTo")} name="userId" required defaultValue="">
                <option value="">{t("choose")}</option>
                {staff.filter((s) => !assignedIds.has(s.id)).map((s) => <option key={s.id} value={s.id}>{s.displayName ? `${s.displayName} · ` : ""}{s.email}</option>)}
              </Select>
              <Button size="sm">{t("assign")}</Button>
            </form>
          )}
          {manager && staff.length === 0 && <p className="mt-3 text-xs text-muted">{t("noAssignable")}</p>}
        </Section>
      </div>

      <Section title={t("documentsTitle")}>
        {c.documents.length === 0 ? <p className="text-sm text-muted">{t("noDocuments")}</p> : (
          <ul className="divide-y divide-line text-sm">
            {c.documents.map((d) => {
              const review = reviews.get(d.id);
              return (
                <li key={d.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      <span className="font-medium">{d.title}</span> <span className="text-muted">· {td(`types.${d.documentType}`)} · {formatSize(d.sizeBytes)} · {td("version", { n: d.versionNumber ?? 1 })}</span>
                      {d.scanStatus === "skipped" && <span className="ms-2 text-xs text-danger">{td("notScanned")}</span>}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="rounded-full border border-line px-3 py-1">{td(`status.${d.status}`)}</span>
                      <a className="text-gold-deep underline underline-offset-4" href={`/${locale}/files/${d.id}`}>{td("download")}</a>
                    </span>
                  </div>
                  {d.status === "rejected" && review?.comments && <p className="text-muted">{td("lastReview", { comment: review.comments })}</p>}
                  {!closed && d.status !== "accepted" && (
                    <form action={act.reviewAction} className="flex flex-wrap items-end gap-3">
                      <H /><input type="hidden" name="documentId" value={d.id} />
                      <Field label={td("reviewComment")} name="comments" maxLength={2000} className="min-w-64 flex-1" />
                      {d.status !== "under_review" && <Button size="sm" variant="secondary" name="decision" value="under_review">{td("markReviewing")}</Button>}
                      <Button size="sm" name="decision" value="accepted">{td("accept")}</Button>
                      <Button size="sm" variant="secondary" name="decision" value="rejected">{td("reject")}</Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="mb-3 font-semibold">{t("requestsTitle")}</h3>
          {c.requests.length > 0 && (
            <ul className="mb-4 divide-y divide-line text-sm">
              {c.requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span>{td(`types.${r.documentType}`)}{r.dueAt && <span className="text-muted"> · {t("dueBy", { date: formatDate(r.dueAt, locale) })}</span>}{r.instructions && <span className="block text-muted">{r.instructions}</span>}</span>
                  <span className="flex items-center gap-3">
                    <span>{td(`requestStatus.${r.status}`)}</span>
                    {(r.status === "requested" || r.status === "overdue") && <form action={act.cancelRequestAction}><H /><input type="hidden" name="requestId" value={r.id} /><button className="text-xs text-danger underline">{td("cancelRequest")}</button></form>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {!closed && (
            <form action={act.requestDocumentAction} className="grid gap-3 md:grid-cols-3">
              <H />
              <Select label={td("upload.type")} name="documentType" required defaultValue="">
                <option value="">{t("choose")}</option>
                {DOCUMENT_TYPES.map((x) => <option key={x} value={x}>{td(`types.${x}`)}</option>)}
              </Select>
              <Field label={td("requestInstructions")} name="instructions" maxLength={2000} />
              <Field label={t("dueDate")} name="dueAt" type="date" dir="ltr" />
              <div className="md:col-span-full"><Button size="sm">{td("requestSubmit")}</Button></div>
            </form>
          )}
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("tasksTitle")}>
          <ul className="divide-y divide-line text-sm">
            {c.tasks.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  <span className={k.status === "done" || k.status === "cancelled" ? "text-muted line-through" : "font-medium"}>{k.title}</span>
                  <span className="text-muted"> · {t(`priorities.${k.priority}`)}{k.dueAt && ` · ${formatDate(k.dueAt, locale)}`}{k.visibleToClient && ` · ${t("visibleToClient")}`}</span>
                </span>
                <form action={act.taskStatusAction} className="flex items-center gap-2">
                  <H /><input type="hidden" name="taskId" value={k.id} />
                  <select name="status" defaultValue={k.status} className="h-9 rounded-[var(--radius-sm)] border border-line bg-paper px-2 text-sm">
                    {TASK_STATUSES.map((s) => <option key={s} value={s}>{t(`taskStatus.${s}`)}</option>)}
                  </select>
                  <Button size="sm" variant="secondary">{t("save")}</Button>
                </form>
              </li>
            ))}
          </ul>
          {!closed && (
            <form action={act.taskAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
              <H />
              <Field label={t("taskTitle")} name="title" required minLength={2} maxLength={300} className="md:col-span-full" />
              <Field label={t("dueDate")} name="dueAt" type="date" dir="ltr" />
              <Select label={t("priority")} name="priority" defaultValue="normal">
                {PRIORITIES.map((x) => <option key={x} value={x}>{t(`priorities.${x}`)}</option>)}
              </Select>
              <label className="flex items-center gap-2 text-sm md:col-span-full"><input type="checkbox" name="visibleToClient" /> {t("showToClient")}</label>
              <div><Button size="sm">{t("addTask")}</Button></div>
            </form>
          )}
        </Section>

        <Section title={t("deadlinesTitle")}>
          <ul className="divide-y divide-line text-sm">
            {c.deadlines.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>{d.label}{d.isStatutory && <span className="ms-2 text-xs text-danger">{t("statutory")}</span>}</span>
                <span className="flex items-center gap-3">
                  <span className={!d.metAt && d.dueAt.getTime() < Date.now() ? "font-semibold text-danger" : ""}>{formatDate(d.dueAt, locale)}</span>
                  {d.metAt ? <span className="text-success">{t("met")}</span> : <form action={act.deadlineMetAction}><H /><input type="hidden" name="deadlineId" value={d.id} /><button className="text-xs underline">{t("markMet")}</button></form>}
                </span>
              </li>
            ))}
          </ul>
          {!closed && (
            <form action={act.deadlineAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
              <H />
              <Field label={t("deadlineLabel")} name="label" required minLength={2} maxLength={300} />
              <Field label={t("dueDate")} name="dueAt" type="date" required dir="ltr" />
              <label className="flex items-center gap-2 text-sm md:col-span-full"><input type="checkbox" name="isStatutory" /> {t("statutoryLabel")}</label>
              <div><Button size="sm">{t("addDeadline")}</Button></div>
            </form>
          )}
        </Section>
      </div>

      <Section title={t("notesTitle")}>
        <form action={act.noteAction} className="space-y-3">
          <H />
          <TextArea label={t("noteBody")} name="body" rows={3} required maxLength={8000} />
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="visibility" value="internal" defaultChecked /> {t("noteInternal")}</label>
            <label className="flex items-center gap-2"><input type="radio" name="visibility" value="client" /> {t("noteClient")}</label>
            <Button size="sm">{t("addNote")}</Button>
          </div>
        </form>
        <ul className="mt-5 space-y-4 text-sm">
          {c.notes.map((n) => (
            <li key={n.id} className={`border-s-2 ps-4 ${n.isInternal ? "border-line" : "border-gold"}`}>
              <p className="whitespace-pre-wrap leading-7">{n.body}</p>
              <p className="mt-1 text-xs text-muted"><bdi dir="ltr">{n.authorEmail}</bdi> · {formatDate(n.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })} · {n.isInternal ? t("noteInternalTag") : t("noteClientTag")}</p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
