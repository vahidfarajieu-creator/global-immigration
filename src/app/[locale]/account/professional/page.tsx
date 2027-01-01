import { asc } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { countries } from "@/db/schema";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { countryOptions } from "@/lib/geo/countries";
import { asCurrentUser } from "@/lib/server/db-context";
import { fileDeps } from "@/lib/server/files/deps";
import { requireUser } from "@/lib/server/session";
import { CHECK_TYPES, getMyProfile, LANGUAGES, missingForSubmission, PROFICIENCY, SPECIALISMS } from "@/modules/professionals/service";
import { DOCUMENT_ERRORS, formatSize } from "../doc-ui";
import { accountErrors } from "../errors";
import * as act from "../professional-actions";

export default async function ProfessionalAccountPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const u = await requireUser(locale);
  const t = await getTranslations("professionals");
  const ta = await getTranslations("account");
  const td = await getTranslations("documents");
  const { v, countryList } = await asCurrentUser(async (tx) => ({
    v: await getMyProfile(tx, u.userId),
    countryList: await tx.select({ iso: countries.isoCode }).from(countries).orderBy(asc(countries.sortOrder), asc(countries.isoCode)),
  }));
  const errors = {
    ...(await accountErrors()),
    ...Object.fromEntries(DOCUMENT_ERRORS.map((k) => [k, td(`errors.${k}`)])),
    ...Object.fromEntries(["already_registered", "incomplete", "invalid_state", "duplicate"].map((k) => [k, t(`errors.${k}`)])),
  };
  const back = `/${locale}/account/professional`;
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const lang = new Intl.DisplayNames([LOCALES[locale].intl], { type: "language" });

  if (!v) {
    return (
      <div className="space-y-6">
        <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={ta("saved")} />
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("joinTitle")}</h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">{t("joinIntro")}</p>
        <form action={act.registerProfessionalAction}><input type="hidden" name="back" value={back} /><Button>{t("joinButton")}</Button></form>
      </div>
    );
  }

  const p = v.professional;
  const frozen = p.status === "under_verification";
  const missing = missingForSubmission(v);
  const bio = (p.bio ?? {}) as { fa?: string; en?: string };
  const specialisms = (p.specialisms ?? []) as string[];
  const deps = fileDeps();
  const uploadsReady = Boolean(deps.store) && (Boolean(deps.scan) || deps.allowUnscanned);
  const Remove = ({ kind, id }: { kind: string; id: string }) => frozen ? null : (
    <form action={act.removeProItemAction}>
      <input type="hidden" name="back" value={back} /><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
      <button className="text-xs text-danger underline underline-offset-4">{t("remove")}</button>
    </form>
  );
  const CountrySelect = ({ name, label, required, all }: { name: string; label: string; required?: boolean; all?: boolean }) => (
    <Select label={label} name={name} required={required} defaultValue="">
      <option value="">{t("choose")}</option>
      {all ? countryOptions(LOCALES[locale].intl).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)
           : countryList.map((c) => <option key={c.iso} value={c.iso}>{region.of(c.iso) ?? c.iso}</option>)}
    </Select>
  );
  return (
    <div className="space-y-8">
      <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={ta("saved")} />
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("myTitle")}</h1>
        <p className="mt-3 inline-block rounded-full border border-gold px-4 py-1 text-sm font-medium">{t(`status.${p.status}`)}</p>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{t(`statusHint.${p.status}`)}</p>
        {p.status === "verified" && p.isPublished && <a href={`/${locale}/professionals/${p.slug}`} className="mt-2 inline-block text-sm text-gold-deep underline underline-offset-4">{t("viewPublic")}</a>}
        {!v.name && <p className="mt-3 rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm">{t("nameMissing")}</p>}
      </div>

      {(p.status === "registered" || p.status === "rejected") && (
        <Section title={t("submitTitle")}>
          {missing.length ? (
            <>
              <p className="mb-3 text-sm">{t("stillMissing")}</p>
              <ul className="list-inside list-disc space-y-1 text-sm text-muted">{missing.map((m) => <li key={m}>{t(`missing.${m}`)}</li>)}</ul>
            </>
          ) : (
            <form action={act.submitProfessionalAction} className="space-y-3">
              <input type="hidden" name="back" value={back} />
              <p className="text-sm leading-7">{t("submitHint")}</p>
              <Button>{t("submitButton")}</Button>
            </form>
          )}
        </Section>
      )}

      <Section title={t("aboutTitle")}>
        <ActionForm action={act.proProfileAction} submit={ta("save")} pendingLabel={ta("pending")} errors={errors} doneText={ta("saved")} className="grid gap-4 md:grid-cols-2">
          <TextArea label={t("bioFa")} name="bioFa" rows={5} maxLength={3000} defaultValue={bio.fa ?? ""} dir="rtl" />
          <TextArea label={t("bioEn")} name="bioEn" rows={5} maxLength={3000} defaultValue={bio.en ?? ""} dir="ltr" />
          <fieldset className="md:col-span-full">
            <legend className="mb-2 text-sm font-medium">{t("specialismsTitle")}</legend>
            <div className="flex flex-wrap gap-4">
              {SPECIALISMS.map((s) => <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" name="specialisms" value={s} defaultChecked={specialisms.includes(s)} /> {t(`specialisms.${s}`)}</label>)}
            </div>
          </fieldset>
        </ActionForm>
      </Section>

      <Section title={t("licencesTitle")}>
        <p className="mb-4 text-sm leading-7 text-muted">{t("licencesHint")}</p>
        {v.registrations.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line text-sm">
            {v.registrations.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>{r.regulatorName} · <bdi dir="ltr">{r.registrationNumber}</bdi> · {region.of(r.countryCode)}{r.validTo && ` · ${t("validTo", { date: formatDate(r.validTo, locale) })}`}</span>
                <Remove kind="registration" id={r.id} />
              </li>
            ))}
          </ul>
        )}
        {!frozen && (
          <ActionForm action={act.registrationAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} reset className="grid gap-4 md:grid-cols-2">
            <Field label={t("regulator")} name="regulatorName" required maxLength={300} />
            <Field label={t("licenceNumber")} name="registrationNumber" required maxLength={120} dir="ltr" />
            <CountrySelect name="countryCode" label={t("licenceCountry")} required all />
            <Field label={t("validToLabel")} name="validTo" type="date" dir="ltr" />
            <Field label={t("registerUrl")} hint={t("registerUrlHint")} name="publicRegisterUrl" type="url" dir="ltr" className="md:col-span-full" />
          </ActionForm>
        )}
      </Section>

      <Section title={t("countriesTitle")}>
        <p className="mb-4 text-sm leading-7 text-muted">{t("countriesHint")}</p>
        {v.countries.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line text-sm">
            {v.countries.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>{region.of(c.countryIso) ?? c.countryIso} · <span className={c.verifiedAt ? "text-success" : "text-muted"}>{c.verifiedAt ? t("approved") : t("awaitingApproval")}</span></span>
                <Remove kind="country" id={c.id} />
              </li>
            ))}
          </ul>
        )}
        {!frozen && (
          <ActionForm action={act.countryRequestAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} reset className="grid gap-4 md:grid-cols-2">
            <CountrySelect name="countryIso" label={t("destination")} required />
            <Select label={t("coveringLicence")} name="registrationId" defaultValue="">
              <option value="">{t("choose")}</option>
              {v.registrations.map((r) => <option key={r.id} value={r.id}>{r.regulatorName} · {r.registrationNumber}</option>)}
            </Select>
          </ActionForm>
        )}
      </Section>

      <Section title={t("evidenceTitle")}>
        <p className="mb-4 text-sm leading-7 text-muted">{t("evidenceHint")}</p>
        <ul className="space-y-5">
          {CHECK_TYPES.map((type) => {
            const check = v.checks.find((c) => c.type === type);
            const doc = check?.evidenceDocumentId ? v.evidence.find((e) => e.id === check.evidenceDocumentId) : null;
            const mandatory = type === "identity" || type === "regulatory_registration";
            return (
              <li key={type} className="space-y-2 border-b border-line pb-5 last:border-0">
                <p className="font-medium">{t(`checks.${type}`)} {mandatory && <span className="text-xs text-danger">({t("required")})</span>}</p>
                {check ? (
                  <p className="text-sm">
                    {t(`checkResult.${check.result}`)}{doc && <> · {doc.filename} · {formatSize(doc.sizeBytes)} · <a className="text-gold-deep underline" href={`/${locale}/files/${doc.id}`}>{td("download")}</a></>}
                    {check.result === "failed" && check.notes && <span className="block text-danger">{check.notes}</span>}
                  </p>
                ) : <p className="text-sm text-muted">{t("notUploaded")}</p>}
                {!frozen && check?.result !== "passed" && (uploadsReady ? (
                  <ActionForm action={act.evidenceAction} submit={td("upload.submit")} pendingLabel={td("upload.pending")} errors={errors} doneText={td("upload.done")} reset className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="type" value={type} />
                    <Field label={td("upload.file")} hint={td("upload.fileHint")} name="file" type="file" required accept="application/pdf,image/jpeg,image/png" />
                  </ActionForm>
                ) : <p className="text-xs text-muted">{td("notConnected")}</p>)}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title={t("qualificationsTitle")}>
        {v.qualifications.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line text-sm">
            {v.qualifications.map((q) => <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{q.title} · {q.institution}{q.countryCode && ` · ${region.of(q.countryCode)}`}</span><Remove kind="qualification" id={q.id} /></li>)}
          </ul>
        )}
        {!frozen && (
          <ActionForm action={act.qualificationAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} reset className="grid gap-4 md:grid-cols-2">
            <Field label={t("qualTitle")} name="title" required maxLength={300} />
            <Field label={t("institution")} name="institution" required maxLength={300} />
            <CountrySelect name="countryCode" label={t("qualCountry")} all />
            <Field label={t("awardedOn")} name="awardedOn" type="date" dir="ltr" />
          </ActionForm>
        )}
      </Section>

      <Section title={t("languagesTitle")}>
        {v.languages.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line text-sm">
            {v.languages.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{lang.of(l.languageCode) ?? l.languageCode} · {t(`proficiency.${l.proficiency}`)}</span><Remove kind="language" id={l.id} /></li>)}
          </ul>
        )}
        <ActionForm action={act.languageAction} submit={t("add")} pendingLabel={ta("pending")} errors={errors} reset className="grid gap-4 md:grid-cols-2">
          <Select label={t("language")} name="languageCode" required defaultValue="">
            <option value="">{t("choose")}</option>
            {LANGUAGES.map((l) => <option key={l} value={l}>{lang.of(l) ?? l}</option>)}
          </Select>
          <Select label={t("level")} name="proficiency" required defaultValue="">
            <option value="">{t("choose")}</option>
            {PROFICIENCY.map((x) => <option key={x} value={x}>{t(`proficiency.${x}`)}</option>)}
          </Select>
        </ActionForm>
      </Section>
    </div>
  );
}
