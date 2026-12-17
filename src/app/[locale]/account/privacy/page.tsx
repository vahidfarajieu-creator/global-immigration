import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { listConsents, OPTIONAL_CONSENTS } from "@/modules/clients/service";
import { myRequests, REQUEST_TYPES, RESPONSE_DAYS } from "@/modules/compliance/data-requests";
import { accountErrors } from "../errors";
import { consentAction, dataRequestAction } from "../records-actions";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("privacy");
  const ta = await getTranslations("account");
  const [consents, requests] = await asCurrentUser(async (tx) => [await listConsents(tx, p.userId), await myRequests(tx, p.userId)] as const);
  const active = (type: string) => consents.find((c) => c.consentType === type && !c.withdrawnAt);
  const privacy = active("privacy");
  const errors = { ...(await accountErrors()), already_open: t("errors.already_open"), reason_required: t("errors.reason_required") };
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("intro")}</p>
      </div>

      <Section title={t("consents")}>
        <ul className="divide-y divide-line border-y border-line">
          <li className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
            <div>
              <p className="font-semibold">{t("types.privacy")}</p>
              <p className="text-muted">{t("required")}{privacy && <> · {t("given", { date: formatDate(privacy.grantedAt, locale) })}</>}</p>
            </div>
            <a className="text-xs text-gold-deep underline" href={`/${locale}/legal/privacy`}>{t("readPolicy")}</a>
          </li>
          {OPTIONAL_CONSENTS.map((type) => {
            const a = active(type);
            return (
              <li key={type} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <div className="max-w-xl">
                  <p className="font-semibold">{t(`types.${type}`)}</p>
                  <p className="text-muted">{t(`descriptions.${type}`)}</p>
                  <p className="mt-1 text-xs">{a ? t("given", { date: formatDate(a.grantedAt, locale) }) : t("notGiven")}</p>
                </div>
                <form action={consentAction}>
                  <input type="hidden" name="type" value={type} /><input type="hidden" name="locale" value={locale} /><input type="hidden" name="give" value={a ? "0" : "1"} />
                  <Button size="sm" variant="secondary">{a ? t("withdraw") : t("give")}</Button>
                </form>
              </li>
            );
          })}
        </ul>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("exportTitle")}>
          <p className="mb-4 text-sm leading-7 text-muted">{t("exportBody")}</p>
          <form method="post" action={`/${locale}/account/privacy/export`}>
            <Button size="sm">{t("exportButton")}</Button>
          </form>
        </Section>
        <Section title={t("requestTitle")}>
          <p className="mb-4 text-sm leading-7 text-muted">{t("requestBody", { days: RESPONSE_DAYS })}</p>
          <ActionForm reset action={dataRequestAction} submit={t("requestSubmit")} pendingLabel={ta("pending")} errors={errors} doneText={t("requestDone", { days: RESPONSE_DAYS })}>
            <Select label={t("requestType")} name="type">{REQUEST_TYPES.map((k) => <option key={k} value={k}>{t(`requestTypes.${k}`)}</option>)}</Select>
            <TextArea label={t("details")} name="details" rows={3} maxLength={2000} hint={t("detailsHint")} />
          </ActionForm>
        </Section>
      </div>

      {requests.length > 0 && (
        <Section title={t("history")}>
          <ul className="divide-y divide-line border-y border-line">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                <span>{t(`requestTypes.${r.type}`)} · {formatDate(r.createdAt, locale)}</span>
                <span className="text-muted">{t(`status.${r.status}`)}{r.status !== "completed" && r.status !== "rejected" && <> · {t("dueBy", { date: formatDate(r.dueAt, locale) })}</>}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
