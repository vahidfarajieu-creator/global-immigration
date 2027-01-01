import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { asCurrentUser } from "@/lib/server/db-context";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { requireUser } from "@/lib/server/session";
import { myOrganisations, ORG_TYPES } from "@/modules/identity/admin";
import { registerOrganisationAction } from "../actions";
import { acceptInvitationAction, consentAction, leaveAction } from "../employer-actions";
import { employerErrors } from "../employer/errors";
import * as em from "@/modules/employer/service";
import { accountErrors } from "../errors";

export default async function OrganisationPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string }> }) {
  const { locale } = await params;
  const { ok } = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("account");
  const te = await getTranslations("employer");
  const eErrors = await employerErrors();
  const { orgs, invitations, memberships, permits } = await asCurrentUser(async (tx) => ({
    orgs: await myOrganisations(tx as never, p.userId),
    invitations: await em.myInvitations(tx),
    memberships: (await em.myMemberships(tx, p.userId)).filter((m) => m.role === "employee"),
    permits: await em.myPermits(tx, p.userId),
  }));
  const hasPending = orgs.some((o) => o.status === "pending_verification" && o.memberRole === "owner");
  return (
    <div className="space-y-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("org.title")}</h1>
      {ok && <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-3 text-sm text-success">{t("org.submitted")}</p>}
      {invitations.length > 0 && (
        <Section title={te("me.invitations")}>
          <ul className="divide-y divide-line border-y border-line">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{i.orgName}</strong> · {te(`roles.${i.role}`)} · {te("invite.until", { date: formatDate(i.expiresAt, locale) })}</span>
                <ActionForm action={acceptInvitationAction} submit={te("me.accept")} errors={eErrors} className="inline">
                  <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={i.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {memberships.length > 0 && (
        <Section title={te("me.employers")}>
          <p className="mb-4 text-sm leading-7 text-muted">{te("me.consentIntro")}</p>
          <ul className="divide-y divide-line border-y border-line">
            {memberships.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{m.orgName}</strong> · {m.consentAt ? te("me.sharingOn", { date: formatDate(m.consentAt, locale) }) : te("me.sharingOff")}</span>
                <span className="flex flex-wrap gap-2">
                  <ActionForm action={consentAction} submit={m.consentAt ? te("me.withdraw") : te("me.give")} errors={eErrors} variant="secondary" className="inline">
                    <input type="hidden" name="locale" value={locale} /><input type="hidden" name="memberId" value={m.id} /><input type="hidden" name="consent" value={m.consentAt ? "0" : "1"} />
                  </ActionForm>
                  <ActionForm action={leaveAction} submit={te("me.leave")} errors={eErrors} variant="secondary" className="inline">
                    <input type="hidden" name="locale" value={locale} /><input type="hidden" name="memberId" value={m.id} />
                  </ActionForm>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {permits.length > 0 && (
        <Section title={te("me.permits")}>
          <ul className="divide-y divide-line border-y border-line">
            {permits.map((pm) => (
              <li key={pm.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                <span>{te(`permitTypes.${pm.permitType}`)} · <span dir="ltr">{pm.countryCode}</span> · {pm.orgName}</span>
                <span className={pm.state === "ok" ? "text-muted" : "text-danger"}>{formatDate(pm.expiresOn, locale)} · {te(`states.${pm.state}`, { days: Math.abs(pm.daysLeft) })}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {orgs.length > 0 && (
        <Section title={t("org.mine")}>
          <ul className="divide-y divide-line border-y border-line">
            {orgs.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{o.status === "verified" && o.memberRole !== "employee" ? <a className="underline underline-offset-4" href={`/${locale}/account/employer/${o.id}`}>{o.legalName}</a> : o.legalName}</strong> · {t(`org.types.${o.type}`)} · {t(`org.roles.${o.memberRole}`)}</span>
                <span className="text-muted">{t(`org.status.${o.status}`)} · {formatDate(o.createdAt, locale)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {hasPending ? (
        <Notice title={t("org.pendingTitle")}>{t("org.pendingBody")}</Notice>
      ) : (
        <Section title={t("org.register")}>
          <p className="mb-5 text-sm leading-7 text-muted">{t("org.intro")}</p>
          <ActionForm action={registerOrganisationAction} submit={t("org.submit")} pendingLabel={t("pending")} errors={await accountErrors()} className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <Select label={t("org.type")} name="type">{ORG_TYPES.map((k) => <option key={k} value={k}>{t(`org.types.${k}`)}</option>)}</Select>
            <Field label={t("org.country")} name="countryCode" required maxLength={2} dir="ltr" defaultValue="IR" hint={t("org.countryHint")} />
            <Field label={t("org.legalName")} name="legalName" required maxLength={300} />
            <Field label={t("org.tradingName")} name="tradingName" maxLength={300} />
            <Field label={t("org.registrationNumber")} name="registrationNumber" required maxLength={100} dir="ltr" />
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
