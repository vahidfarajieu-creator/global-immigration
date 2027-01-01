import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { db } from "@/db/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { LOCALES, LOCALE_CODES, type Locale } from "@/i18n/locales";
import { requireUser } from "@/lib/server/session";
import { getAccount, listSessions } from "@/modules/identity/accounts";
import { Icon } from "@/components/ui/icon";
import { myToday } from "@/modules/platform/today";
import { dashboardSummary } from "@/modules/clients/service";
import { asCurrentUser } from "@/lib/server/db-context";
import { changePasswordAction, profileAction, revokeSessionAction } from "./actions";
import { accountErrors } from "./errors";

export default async function AccountPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const [a, sessions, errors, summary, today] = await Promise.all([getAccount(db, p.userId), listSessions(db, p.userId), accountErrors(), asCurrentUser((tx) => dashboardSummary(tx, p.userId)), asCurrentUser((tx) => myToday(tx, p.userId))]);
  const t = await getTranslations("account");
  const cards: { icon: string; href: string; title: string; text: string; on: boolean }[] = [
    { icon: "chat", href: "messages", title: t("nav.messages"), text: today.messages ? t("today.messages", { n: formatNumber(today.messages, locale) }) : t("today.noMessages"), on: today.messages > 0 },
    { icon: "source", href: "cases", title: t("nav.documents"), text: today.documents ? t("today.documents", { n: formatNumber(today.documents, locale) }) + (today.documentsDue ? ` · ${t("today.due", { date: formatDate(today.documentsDue, locale, { dateStyle: "medium" }) })}` : "") : t("today.noDocuments"), on: today.documents > 0 },
    { icon: "calendar", href: "appointments", title: t("nav.appointments"), text: today.nextAppointment ? formatDate(today.nextAppointment, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran" }) : t("today.noAppointment"), on: !!today.nextAppointment },
    { icon: "coins", href: "invoices", title: t("nav.invoices"), text: today.unpaid ? t("today.unpaid", { n: formatNumber(today.unpaid, locale) }) : t("today.noUnpaid"), on: today.unpaid > 0 },
  ];
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">{t("overview.title")}</h1>
        <p className="mt-2 text-sm text-muted">{t("overview.since", { date: formatDate(a.createdAt, locale) })}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <li key={c.href}>
            <a href={`/${locale}/account/${c.href}`} className={`flex h-full items-center gap-4 rounded-[var(--radius-md)] border bg-paper p-5 shadow-sm transition hover:border-gold hover:shadow-md ${c.on ? "border-gold/60" : "border-line"}`}>
              <Icon name={c.icon} className={`h-12 w-12 shrink-0 rounded-2xl p-3 ${c.on ? "bg-ink text-gold" : "bg-sky text-muted"}`} />
              <span className="min-w-0"><span className="block font-bold">{c.title}</span><span className={`mt-0.5 block text-sm leading-6 ${c.on ? "font-medium text-gold-deep" : "text-muted"}`}>{c.text}</span></span>
            </a>
          </li>
        ))}
      </ul>
      <h2 className="text-lg font-bold">{t("dash.recordsTitle")}</h2>
      <ul className="!mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: "records", label: t("dash.nationalities"), n: summary.nationalities },
          { href: "records", label: t("dash.addresses"), n: summary.addresses },
          { href: "records", label: t("dash.family"), n: summary.dependants },
          { href: "organisation", label: t("dash.organisations"), n: summary.organisations },
        ].map((c) => (
          <li key={c.label}>
            <a href={`/${locale}/account/${c.href}`} className="block rounded-[var(--radius-md)] border border-line bg-paper p-4 shadow-sm hover:border-gold">
              <p className="text-sm text-muted">{c.label}</p>
              <p className="mt-1 text-2xl font-bold">{formatNumber(c.n, locale)}</p>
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
