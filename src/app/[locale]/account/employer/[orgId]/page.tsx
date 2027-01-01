import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import * as em from "@/modules/employer/service";
import {
  addPermitAction, changeRoleAction, deletePermitAction, inviteAction, removeMemberAction, revokeInvitationAction,
} from "../../employer-actions";
import { employerErrors } from "../errors";

const STATE_CLASS: Record<em.ExpiryState, string> = {
  expired: "bg-danger/10 text-danger", within30: "bg-danger/5 text-danger", within90: "bg-gold/10 text-gold-deep", ok: "text-muted",
};

export default async function EmployerDashboard({ params }: { params: Promise<{ locale: Locale; orgId: string }> }) {
  const { locale, orgId } = await params;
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
      };
    });
  } catch (e) {
    if (e instanceof em.EmployerError && e.code === "not_verified") return <Notice title={t("notVerifiedTitle")}>{t("notVerifiedBody")}</Notice>;
    if (e instanceof em.EmployerError) notFound();
    throw e;
  }
  const { dash, manager, members, permits, invitations, cases, invoices } = data;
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
                    <td dir="ltr">{pm.countryCode}</td>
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
                <span><strong dir="ltr">{cs.reference}</strong> · {cs.name ?? cs.email} · <span dir="ltr">{cs.countryIso}</span></span>
                <span className="text-muted">{t(`caseStatus.${cs.status}`)}{cs.nextDeadline ? ` · ${t("cases.next")} ${formatDate(cs.nextDeadline, locale)}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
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
                <span dir="ltr" className="font-semibold">{b.number}</span>
                <span>{Number(b.total).toLocaleString(locale)} <span dir="ltr">{b.currency}</span> · {t(`invoiceStatus.${b.status}`)}{b.dueAt ? ` · ${t("invoices.due", { date: formatDate(b.dueAt, locale) })}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
