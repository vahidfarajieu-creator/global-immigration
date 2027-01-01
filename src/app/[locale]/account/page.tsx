import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { db } from "@/db/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { LOCALES, LOCALE_CODES, type Locale } from "@/i18n/locales";
import { requireUser } from "@/lib/server/session";
import { getAccount, listSessions } from "@/modules/identity/accounts";
import { dashboardSummary } from "@/modules/clients/service";
import { asCurrentUser } from "@/lib/server/db-context";
import { changePasswordAction, profileAction, revokeSessionAction } from "./actions";
import { accountErrors } from "./errors";

export default async function AccountPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const [a, sessions, errors, summary] = await Promise.all([getAccount(db, p.userId), listSessions(db, p.userId), accountErrors(), asCurrentUser((tx) => dashboardSummary(tx, p.userId))]);
  const t = await getTranslations("account");
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("overview.title")}</h1>
        <p className="mt-2 text-sm text-muted">{t("overview.since", { date: formatDate(a.createdAt, locale) })}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "records", label: t("dash.nationalities"), n: summary.nationalities },
          { href: "records", label: t("dash.addresses"), n: summary.addresses },
          { href: "records", label: t("dash.family"), n: summary.dependants },
          { href: "organisation", label: t("dash.organisations"), n: summary.organisations },
        ].map((c) => (
          <li key={c.label}>
            <a href={`/${locale}/account/${c.href}`} className="block rounded-[var(--radius-md)] border border-line bg-paper p-5 hover:border-gold">
              <p className="text-sm text-muted">{c.label}</p>
              <p className="mt-2 font-[family-name:var(--font-display)] text-3xl">{formatNumber(c.n, locale)}</p>
            </a>
          </li>
        ))}
      </ul>
      {!summary.hasRecord && (
        <p className="rounded-[var(--radius-sm)] border border-gold/40 bg-[#fdf9ef] p-4 text-sm leading-7">
          {t("dash.start")} <a className="text-gold-deep underline" href={`/${locale}/account/records`}>{t("nav.records")}</a>
        </p>
      )}
      {!a.mfaEnabled && (
        <p className="rounded-[var(--radius-sm)] border border-gold/40 bg-[#fdf9ef] p-4 text-sm leading-7">
          {t("overview.mfaSuggest")} <a className="text-gold-deep underline" href={`/${locale}/account/security`}>{t("nav.security")}</a>
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("profile.title")}>
          <ActionForm action={profileAction} submit={t("save")} pendingLabel={t("pending")} errors={errors} doneText={t("saved")}>
            <input type="hidden" name="locale" value={locale} />
            <Field label={t("givenName")} name="givenName" defaultValue={a.givenName ?? ""} required maxLength={120} />
            <Field label={t("familyName")} name="familyName" defaultValue={a.familyName ?? ""} required maxLength={120} />
            <Field label={t("email")} name="emailShown" defaultValue={a.email} disabled dir="ltr" hint={t("profile.emailFixed")} />
            <Select label={t("profile.language")} name="preferredLocale" defaultValue={a.preferredLocale}>
              {LOCALE_CODES.map((l) => <option key={l} value={l}>{LOCALES[l].label}</option>)}
            </Select>
          </ActionForm>
        </Section>
        <Section title={t("changePw.title")}>
          <ActionForm reset action={changePasswordAction} submit={t("changePw.submit")} pendingLabel={t("pending")} errors={errors} doneText={t("changePw.done")}>
            <input type="hidden" name="locale" value={locale} />
            <Field label={t("changePw.current")} name="current" type="password" autoComplete="current-password" required dir="ltr" />
            <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" required minLength={12} dir="ltr" hint={t("passwordHint")} />
            <Field label={t("confirmPassword")} name="confirm" type="password" autoComplete="new-password" required dir="ltr" />
          </ActionForm>
        </Section>
      </div>
      <Section title={t("sessions.title")}>
        <p className="mb-4 text-sm text-muted">{t("sessions.intro")}</p>
        <ul className="divide-y divide-line border-y border-line">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p dir="ltr" className="text-start">{(s.userAgent ?? "—").slice(0, 90)}</p>
                <p className="text-xs text-muted">{formatDate(s.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })} · <bdi>{s.ipAddress ?? "—"}</bdi></p>
              </div>
              {s.id === p.sessionId ? (
                <span className="text-xs text-success">{t("sessions.current")}</span>
              ) : (
                <form action={revokeSessionAction}>
                  <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={s.id} />
                  <button className="text-xs text-danger underline underline-offset-4">{t("sessions.revoke")}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
