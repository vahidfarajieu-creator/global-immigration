import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { countryOptions } from "@/lib/geo/countries";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { ACQUIRED_BY, ADDRESS_KINDS, getRecords, MARITAL_STATUSES, RELATIONSHIPS } from "@/modules/clients/service";
import { accountErrors } from "../errors";
import { addressAction, dependantAction, nationalityAction, personalAction, removeRecordAction } from "../records-actions";

export default async function RecordsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("records");
  const ta = await getTranslations("account");
  const r = await asCurrentUser((tx) => getRecords(tx, p.userId));
  const errors = { ...(await accountErrors()), duplicate: t("errors.duplicate") };
  const countries = countryOptions(LOCALES[locale].intl);
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const country = (c: string | null) => (c ? (region.of(c) ?? c) : "—");
  const CountrySelect = ({ name, label, required, value }: { name: string; label: string; required?: boolean; value?: string | null }) => (
    <Select label={label} name={name} required={required} defaultValue={value ?? ""}>
      <option value="">{t("choose")}</option>
      {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
    </Select>
  );
  const Remove = ({ kind, id }: { kind: string; id: string }) => (
    <form action={removeRecordAction}>
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
      <button className="text-xs text-danger underline underline-offset-4">{t("remove")}</button>
    </form>
  );
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("intro")}</p>
      </div>

      <Section title={t("personal")}>
        <ActionForm action={personalAction} submit={ta("save")} pendingLabel={ta("pending")} errors={errors} doneText={ta("saved")} className="grid gap-4 md:grid-cols-2">
          <Field label={t("dateOfBirth")} name="dateOfBirth" type="date" dir="ltr" defaultValue={r.profile?.dateOfBirth ?? ""} />
          <CountrySelect name="countryOfResidence" label={t("residence")} value={r.client?.countryOfResidence} />
          <Select label={t("marital")} name="maritalStatus" defaultValue={r.client?.maritalStatus ?? ""}>
            <option value="">{t("choose")}</option>
            {MARITAL_STATUSES.map((m) => <option key={m} value={m}>{t(`maritalStatus.${m}`)}</option>)}
          </Select>
          <Field label={t("occupation")} name="occupation" maxLength={200} defaultValue={r.client?.occupation ?? ""} />
        </ActionForm>
      </Section>

      <Section title={t("nationalities")}>
        {r.nationalities.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line">
            {r.nationalities.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <strong>{country(n.countryCode)}</strong>
                  {n.isPrimary && <span className="ms-2 text-xs text-gold-deep">{t("primary")}</span>}
                  {n.acquiredBy && <span className="text-muted"> · {t(`acquired.${n.acquiredBy}`)}</span>}
                  {n.passportMasked && <span className="text-muted"> · {t("passport")} <bdi dir="ltr">{n.passportMasked}</bdi></span>}
                  {n.passportExpiry && <span className="text-muted"> · {t("expires")} {formatDate(n.passportExpiry, locale)}</span>}
                </span>
                <Remove kind="nationality" id={n.id} />
              </li>
            ))}
          </ul>
        )}
        <ActionForm reset action={nationalityAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} variant="secondary" className="grid gap-4 md:grid-cols-2">
          <CountrySelect name="countryCode" label={t("country")} required />
          <Select label={t("acquiredBy")} name="acquiredBy" defaultValue="">
            <option value="">{t("choose")}</option>
            {ACQUIRED_BY.map((a) => <option key={a} value={a}>{t(`acquired.${a}`)}</option>)}
          </Select>
          <Field label={t("passportNumber")} name="passportNumber" dir="ltr" maxLength={20} autoComplete="off" hint={t("passportHint")} />
          <Field label={t("passportExpiry")} name="passportExpiry" type="date" dir="ltr" />
          <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="isPrimary" /> {t("primaryLabel")}</label>
        </ActionForm>
      </Section>

      <Section title={t("addresses")}>
        {r.addresses.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line">
            {r.addresses.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><span className="me-2 text-xs text-muted">{t(`addressKind.${a.kind}`)}</span>{[a.line1, a.line2, a.city, a.region, a.postalCode].filter(Boolean).join("، ")} · {country(a.countryCode)}</span>
                <Remove kind="address" id={a.id} />
              </li>
            ))}
          </ul>
        )}
        <ActionForm reset action={addressAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} variant="secondary" className="grid gap-4 md:grid-cols-2">
          <Select label={t("addressType")} name="kind">{ADDRESS_KINDS.map((k) => <option key={k} value={k}>{t(`addressKind.${k}`)}</option>)}</Select>
          <CountrySelect name="countryCode" label={t("country")} required />
          <Field label={t("line1")} name="line1" required maxLength={300} className="md:col-span-2" />
          <Field label={t("line2")} name="line2" maxLength={300} className="md:col-span-2" />
          <Field label={t("city")} name="city" required maxLength={120} />
          <Field label={t("region")} name="region" maxLength={120} />
          <Field label={t("postalCode")} name="postalCode" maxLength={32} dir="ltr" />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("from")} name="validFrom" type="date" dir="ltr" />
            <Field label={t("to")} name="validTo" type="date" dir="ltr" />
          </div>
        </ActionForm>
      </Section>

      <Section title={t("family")}>
        <p className="mb-4 text-sm text-muted">{t("familyHint")}</p>
        {r.dependants.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line">
            {r.dependants.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{d.givenName} {d.familyName}</strong> · {t(`relationship.${d.relationship}`)}{d.dateOfBirth && <> · {formatDate(d.dateOfBirth, locale)}</>}{d.nationalityCode && <> · {country(d.nationalityCode)}</>}</span>
                <Remove kind="dependant" id={d.id} />
              </li>
            ))}
          </ul>
        )}
        <ActionForm reset action={dependantAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} variant="secondary" className="grid gap-4 md:grid-cols-2">
          <Select label={t("relationshipLabel")} name="relationship">{RELATIONSHIPS.map((k) => <option key={k} value={k}>{t(`relationship.${k}`)}</option>)}</Select>
          <Field label={t("dateOfBirth")} name="dateOfBirth" type="date" dir="ltr" />
          <Field label={ta("givenName")} name="givenName" required maxLength={120} />
          <Field label={ta("familyName")} name="familyName" required maxLength={120} />
          <CountrySelect name="nationalityCode" label={t("nationality")} />
        </ActionForm>
      </Section>
    </div>
  );
}
