import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { Hidden, inputClass, Labeled, OpsFlash } from "@/components/admin/ui";
import { RunView } from "@/components/assistants/run-view";
import { ConversationList } from "@/components/messages/conversation-list";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { formatDate, formatNumber } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { startAction } from "@/lib/server/message-actions";
import { loadRun } from "@/modules/ai/assistants";
import { checkableCountries, orgAssessments } from "@/modules/eligibility/service";
import * as em from "@/modules/employer/service";
import { listSubscriptions } from "@/modules/finance/service";
import { listConversations } from "@/modules/messaging/service";
import {
  addPermitAction, changeRoleAction, deletePermitAction, inviteAction, removeMemberAction, revokeInvitationAction,
} from "../../employer-actions";
import { employerAssistantAction } from "../../work-actions";
import { employerErrors } from "../errors";

const STATE_CLASS: Record<em.ExpiryState, string> = {
  expired: "bg-danger/10 text-danger", within30: "bg-danger/5 text-danger", within90: "bg-gold/10 text-gold-deep", ok: "text-muted",
};

export default async function EmployerDashboard({ params, searchParams }: { params: Promise<{ locale: Locale; orgId: string }>; searchParams: Promise<{ run?: string; ok?: string; error?: string }> }) {
  const { locale, orgId } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  if (!/^[0-9a-f-]{36}$/i.test(orgId)) notFound();
  const t = await getTranslations("employer");
  const errors = await employerErrors();
  let data;
  try {
    data = await asCurrentUser(async (tx) => {
      const dash = await em.dashboard(tx, p.userId, orgId);
      const manager = dash.role === "owner" || dash.role === "hr_admin";
      return {
        dash, manager,
        members: await em.listMembers(tx, p.userId, orgId),
        permits: await em.listPermits(tx, p.userId, orgId),
        invitations: manager ? await em.listInvitations(tx, p.userId, orgId) : [],
        cases: await em.sharedCases(tx, p.userId, orgId),
        invoices: await em.orgInvoices(tx, p.userId, orgId),
        missing: await em.openDocumentRequests(tx, p.userId, orgId),
        checks: await orgAssessments(tx, orgId),
        checkCountries: await checkableCountries(tx),
        talks: manager ? await listConversations(tx, p.userId, { kind: "employer", organisationId: orgId }) : [],
        subs: manager ? await listSubscriptions(tx, { organisationId: orgId }) : [],
        run: sp.run && /^[0-9a-f-]{36}$/i.test(sp.run) ? await loadRun(tx, sp.run, "employer_assistant") : null,
      };
    });
  } catch (e) {
    if (e instanceof em.EmployerError && e.code === "not_verified") return <Notice title={t("notVerifiedTitle")}>{t("notVerifiedBody")}</Notice>;
    if (e instanceof em.EmployerError) notFound();
    throw e;
  }
  const { dash, manager, members, permits, invitations, cases, invoices, missing, checks, checkCountries, talks, subs, run } = data;
  const x = await getTranslations("emp");
  const ta = await getTranslations("assistants");
  const td = await getTranslations("documents");
  const tm = await getTranslations("msgs");
  const to = await getTranslations("ops");
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const back = `account/employer/${orgId}`;
  const perCase = [...new Set(missing.map((m) => m.reference))].map((ref) => ({ ref, rows: missing.filter((m) => m.reference === ref) }));
  const employees = members.filter((m) => m.role === "employee");
  const hidden = (k: string, v: string) => <input type="hidden" name={k} value={v} />;
  const base = <>{hidden("locale", locale)}{hidden("orgId", orgId)}</>;
  const c = dash.counts;
  const tiles: [string, number, string?][] = [
    [t("tiles.employees"), c.employees], [t("tiles.consented"), c.consented], [t("tiles.expired"), c.expired, c.expired ? "text-danger" : ""],
    [t("tiles.within30"), c.within30, c.within30 ? "text-danger" : ""], [t("tiles.within90"), c.within90], [t("tiles.openCases"), c.openCases],
    [t("tiles.openInvitations"), c.openInvitations], [t("tiles.unpaid"), c.unpaidInvoices],
  ];
  return (
    <div className="space-y-10">
      <OpsFlash q={{ ok: sp.ok, error: sp.error }} />
      <div>
        <p className="text-sm text-muted">{t(`roles.${dash.role}`)}</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{dash.org.legalName}</h1>
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, n, cls]) => (
          <li key={label} className="rounded-[var(--radius-md)] border border-line bg-paper p-4 shadow-sm">
            <p className={`text-2xl font-semibold ${cls ?? ""}`}>{n.toLocaleString(locale)}</p>
            <p className="text-xs text-muted">{label}</p>
          </li>
        ))}
      </ul>

      <Section title={t("permits.title")}>
        <p className="mb-4 text-sm leading-7 text-muted">{t("permits.intro")}</p>
        {permits.length === 0 ? <p className="text-sm text-muted">{t("permits.none")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-start text-xs text-muted"><tr><th className="py-2 text-start">{t("permits.person")}</th><th className="text-start">{t("permits.type")}</th><th className="text-start">{t("permits.country")}</th><th className="text-start">{t("permits.expires")}</th><th className="text-start">{t("permits.state")}</th><th /></tr></thead>
              <tbody className="divide-y divide-line">
                {permits.map((pm) => (
                  <tr key={pm.id}>
                    <td className="py-2">{pm.name ?? <span dir="ltr">{pm.email}</span>}</td>
                    <td>{t(`permitTypes.${pm.permitType}`)}</td>
                    <td>{region.of(pm.countryCode) ?? pm.countryCode}</td>
                    <td>{formatDate(pm.expiresOn, locale)}</td>
                    <td><span className={`px-2 py-0.5 text-xs ${STATE_CLASS[pm.state]}`}>{t(`states.${pm.state}`, { days: Math.abs(pm.daysLeft) })}</span></td>
                    <td className="text-end">{manager && (
                      <ActionForm action={deletePermitAction} submit={t("remove")} errors={errors} variant="secondary" className="inline">{base}{hidden("id", pm.id)}</ActionForm>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {manager && employees.length > 0 && (
          <div className="mt-6 border-t border-line pt-6">
            <h3 className="mb-4 font-semibold">{t("permits.add")}</h3>
            <ActionForm action={addPermitAction} submit={t("permits.addSubmit")} pendingLabel="…" errors={errors} reset doneText={t("saved")} className="grid gap-4 md:grid-cols-2">
              {base}
              <Select label={t("permits.person")} name="memberId">{employees.map((m) => <option key={m.id} value={m.id}>{m.name ?? m.email}</option>)}</Select>
              <Select label={t("permits.type")} name="permitType">{em.PERMIT_TYPES.map((k) => <option key={k} value={k}>{t(`permitTypes.${k}`)}</option>)}</Select>
              <Field label={t("permits.country")} name="countryCode" required maxLength={2} dir="ltr" hint={t("permits.countryHint")} />
              <Field label={t("permits.expires")} name="expiresOn" type="date" required dir="ltr" />
              <Field label={t("permits.note")} name="note" maxLength={500} className="md:col-span-2" />
            </ActionForm>
          </div>
        )}
      </Section>

      <Section title={t("cases.title")}>
        <p className="mb-4 text-sm leading-7 text-muted">{t("cases.intro")}</p>
        {cases.length === 0 ? <p className="text-sm text-muted">{t("cases.none")}</p> : (
          <ul className="divide-y divide-line border-y border-line text-sm">
            {cases.map((cs) => (
              <li key={cs.id} className="flex flex-wrap justify-between gap-3 py-3">
                <span><strong dir="ltr">{cs.reference}</strong> · {cs.name ?? cs.email} · {region.of(cs.countryIso) ?? cs.countryIso}</span>
                <span className="text-muted">{t(`caseStatus.${cs.status}`)}{cs.nextDeadline ? ` · ${t("cases.next")} ${formatDate(cs.nextDeadline, locale)}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
        {perCase.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 font-semibold">{x("missing")}</h3>
            <ul className="space-y-2 text-sm">{perCase.map((c) => <li key={c.ref} className="rounded-[var(--radius-sm)] bg-gold/10 px-4 py-3"><strong>{x("missingN", { ref: c.ref, n: formatNumber(c.rows.length, locale) })}</strong><span className="mt-1 block text-muted">{c.rows[0]!.name ?? c.rows[0]!.email}: {c.rows.map((r) => (td.has(`types.${r.type}`) ? td(`types.${r.type}`) : r.type)).join(locale === "fa" ? "، " : ", ")}</span></li>)}</ul>
          </div>
        )}
      </Section>

      <Section title={x("checks")}>
        <p className="mb-4 text-sm leading-7 text-muted">{x("checksLead")}</p>
        {checks.length > 0 && <ul className="mb-6 divide-y divide-line border-y border-line text-sm">{checks.map((c) => <li key={c.id} className="flex flex-wrap justify-between gap-3 py-3"><span><strong dir="auto">{c.subjectLabel || "—"}</strong> · {region.of(c.iso) ?? c.iso}{c.completedAt ? ` · ${formatDate(c.completedAt, locale, { dateStyle: "medium" })}` : ""}</span><a className="text-gold-deep underline underline-offset-4" href={`/${locale}/eligibility/result/${c.id}`}>{x("result")}</a></li>)}</ul>}
        {checkCountries.length === 0 ? <p className="text-sm text-muted">{x("noCountries")}</p> : (
          <form action={`/${locale}/eligibility`} method="get" className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <input type="hidden" name="org" value={orgId} />
            <Labeled label={x("who")}><input name="who" list="team-names" required maxLength={120} className={inputClass} /></Labeled>
            <datalist id="team-names">{employees.map((m) => <option key={m.id} value={m.name ?? m.email} />)}</datalist>
            <Labeled label={x("chooseCountry")}><select name="country" className={inputClass}>{checkCountries.map((c) => <option key={c} value={c}>{region.of(c) ?? c}</option>)}</select></Labeled>
            <Button>{x("newCheck")}</Button>
          </form>
        )}
      </Section>

      <Section title={x("assistant")}>
        <p className="mb-4 text-sm leading-7 text-muted">{ta("employerLead")}</p>
        <form action={employerAssistantAction} className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Hidden locale={locale} back={back} orgId={orgId} />
          <Labeled label={x("ask")}><input name="question" maxLength={500} className={inputClass} /></Labeled>
          <Button>{ta("run")}</Button>
        </form>
        {run && <div id="assistant" className="mt-6 scroll-mt-24 space-y-3"><RunView run={run} locale={locale} /><p className="text-sm text-muted">{ta("notAdvice")}</p></div>}
      </Section>

      <Section title={x("reports")}>
        <p className="mb-4 text-sm leading-7 text-muted">{x("reportsLead")}</p>
        <div className="flex flex-wrap gap-3">{([["permits", "permitsCsv"], ["team", "teamCsv"], ["cases", "casesCsv"], ["invoices", "invoicesCsv"]] as const).map(([k, label]) => <a key={k} href={`/${locale}/account/employer/${orgId}/export?kind=${k}`} className={buttonClass("secondary", "sm")}>{x(label)}</a>)}</div>
      </Section>

      <Section title={t("members.title")}>
        <ul className="divide-y divide-line border-y border-line text-sm">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>{m.name ?? ""} <span dir="ltr" className="text-muted">{m.email}</span> · {t(`roles.${m.role}`)}{m.role === "employee" ? ` · ${m.consentAt ? t("members.sharing") : t("members.notSharing")}` : ""}</span>
              {manager && m.role !== "owner" && m.userId !== p.userId && (
                <span className="flex flex-wrap items-end gap-2">
                  <ActionForm action={changeRoleAction} submit={t("members.change")} errors={errors} variant="secondary" className="flex items-end gap-2">
                    {base}{hidden("memberId", m.id)}
                    <Select label={t("members.role")} name="role" defaultValue={m.role}>{em.INVITE_ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}</Select>
                  </ActionForm>
                  <ActionForm action={removeMemberAction} submit={t("remove")} errors={errors} variant="secondary" className="inline">{base}{hidden("memberId", m.id)}</ActionForm>
                </span>
              )}
            </li>
          ))}
        </ul>
        {manager && (
          <div className="mt-6 border-t border-line pt-6">
            <h3 className="mb-2 font-semibold">{t("invite.title")}</h3>
            <p className="mb-4 text-sm leading-7 text-muted">{t("invite.intro")}</p>
            <ActionForm action={inviteAction} submit={t("invite.submit")} pendingLabel="…" errors={errors} reset doneText={t("invite.sent")} className="grid gap-4 md:grid-cols-2">
              {base}
              <Field label={t("invite.email")} name="email" type="email" required maxLength={320} dir="ltr" />
              <Select label={t("members.role")} name="role" defaultValue="employee">{em.INVITE_ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}</Select>
            </ActionForm>
            {invitations.length > 0 && (
              <ul className="mt-6 divide-y divide-line border-y border-line text-sm">
                {invitations.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span><span dir="ltr">{i.email}</span> · {t(`roles.${i.role}`)} · {t("invite.until", { date: formatDate(i.expiresAt, locale) })}</span>
                    <ActionForm action={revokeInvitationAction} submit={t("invite.revoke")} errors={errors} variant="secondary" className="inline">{base}{hidden("id", i.id)}</ActionForm>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Section>

      <Section title={t("invoices.title")}>
        {invoices.length === 0 ? <p className="text-sm text-muted">{t("invoices.none")}</p> : (
          <ul className="divide-y divide-line border-y border-line text-sm">
            {invoices.map((b) => (
              <li key={b.id} className="flex flex-wrap justify-between gap-3 py-3">
                <a href={`/${locale}/account/invoices/${b.id}`} dir="ltr" className="font-semibold text-gold-deep underline underline-offset-4">{b.number}</a>
                <span>{Number(b.total).toLocaleString(locale)} <span dir="ltr">{b.currency}</span> · {t(`invoiceStatus.${b.status}`)}{b.dueAt ? ` · ${t("invoices.due", { date: formatDate(b.dueAt, locale) })}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
        {subs.length > 0 && <div className="mt-6"><h3 className="mb-2 font-semibold">{x("subscription")}</h3><ul className="space-y-1 text-sm">{subs.map((s) => <li key={s.id}>{(s.planName as Record<string, string>)[locale] || (s.planName as Record<string, string>).fa} · {to(`subs.state.${s.status}`)} · {x("until", { date: formatDate(s.end, locale, { dateStyle: "medium" }) })}</li>)}</ul></div>}
      </Section>

      {manager && (
        <Section title={x("messages")}>
          <p className="mb-4 text-sm leading-7 text-muted">{x("messagesLead")}</p>
          {talks.length > 0 && <div className="mb-6"><ConversationList rows={talks} locale={locale} base="/account/messages" /></div>}
          <form action={startAction} className="space-y-4">
            <Hidden locale={locale} back={back} kind="employer" organisationId={orgId} />
            <Field label={tm("subject")} name="subject" required minLength={2} maxLength={200} />
            <TextArea label={tm("body")} name="body" required maxLength={8000} rows={4} hint={tm("safety")} />
            <Button>{tm("send")}</Button>
          </form>
        </Section>
      )}
    </div>
  );
}
