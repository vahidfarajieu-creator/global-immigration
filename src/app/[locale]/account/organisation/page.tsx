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
import { accountErrors } from "../errors";

export default async function OrganisationPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string }> }) {
  const { locale } = await params;
  const { ok } = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("account");
  const orgs = await asCurrentUser((tx) => myOrganisations(tx as never, p.userId));
  const hasPending = orgs.some((o) => o.status === "pending_verification" && o.memberRole === "owner");
  return (
    <div className="space-y-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("org.title")}</h1>
      {ok && <p role="status" className="border-s-2 border-success bg-success/5 p-3 text-sm text-success">{t("org.submitted")}</p>}
      {orgs.length > 0 && (
        <Section title={t("org.mine")}>
          <ul className="divide-y divide-line border-y border-line">
            {orgs.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{o.legalName}</strong> · {t(`org.types.${o.type}`)} · {t(`org.roles.${o.memberRole}`)}</span>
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
