import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { getForReview, MANDATORY_CHECKS, ProfessionalError } from "@/modules/professionals/service";
import { formatSize } from "../../../account/doc-ui";
import * as act from "../../professional-actions";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function ProfessionalReviewPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const u = await requirePermission(locale, "professional:verify");
  if (!UUID.test(id)) notFound();
  const t = await getTranslations("professionals");
  const tp = await getTranslations("people");
  const td = await getTranslations("documents");
  const r = await asCurrentUser(async (tx) => {
    try {
      return await getForReview(tx, { userId: u.userId, roles: u.roles }, id);
    } catch (e) {
      if (e instanceof ProfessionalError) return null;
      throw e;
    }
  });
  if (!r) notFound();
  const p = r.professional;
  const back = `/${locale}/admin/professionals/${id}`;
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const lang = new Intl.DisplayNames([LOCALES[locale].intl], { type: "language" });
  const bio = (p.bio ?? {}) as { fa?: string; en?: string };
  const errors = { forbidden: tp("forbidden"), invalid_input: tp("forbidden"), ...Object.fromEntries(["not_found", "invalid_state", "self_review", "verification_incomplete", "notes_required"].map((k) => [k, t(`errors.${k}`)])) };
  const H = () => <><input type="hidden" name="back" value={back} /><input type="hidden" name="professionalId" value={id} /></>;
  const checksOk = MANDATORY_CHECKS.every((type) => r.checks.some((c) => c.type === type && c.result === "passed"));
  const regById = new Map(r.registrations.map((x) => [x.id, x]));
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={tp("saved")} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <a href={`/${locale}/admin/professionals`} className="text-sm text-gold-deep underline underline-offset-4">{t("backToQueue")}</a>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">{r.name ?? "—"}</h1>
          <p className="mt-1 text-sm text-muted"><bdi dir="ltr">{r.email}</bdi></p>
        </div>
        <div className="text-end text-sm">
          <p className="inline-block rounded-full border border-gold px-4 py-1 font-medium">{t(`status.${p.status}`)}</p>
          {p.verifiedAt && <p className="mt-2 text-muted">{t("verifiedOn", { date: formatDate(p.verifiedAt, locale) })}</p>}
        </div>
      </div>
      {r.isSelf && <p className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm">{t("errors.self_review")}</p>}

      <Section title={t("evidenceTitle")}>
        {r.checks.length === 0 ? <p className="text-sm text-muted">{t("noEvidence")}</p> : (
          <ul className="space-y-5">
            {r.checks.map((c) => {
              const doc = r.evidence.find((e) => e.id === c.evidenceDocumentId);
              return (
                <li key={c.id} className="space-y-3 border-b border-line pb-5 last:border-0">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{t(`checks.${c.type}`)} · {t(`checkResult.${c.result}`)}{c.checkedAt && <span className="text-muted"> · {formatDate(c.checkedAt, locale)}</span>}</span>
                    {doc && <span>{doc.filename} · {formatSize(doc.sizeBytes)} · {td("version", { n: doc.versionNumber ?? 1 })} {doc.scanStatus === "skipped" && <span className="text-danger">({td("notScanned")})</span>} <a className="text-gold-deep underline" href={`/${locale}/files/${doc.id}`}>{td("download")}</a></span>}
                  </div>
                  {c.notes && <p className="text-sm text-muted">{c.notes}</p>}
                  {!r.isSelf && c.result === "pending" && (
                    <form action={act.decideCheckAction} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="back" value={back} /><input type="hidden" name="checkId" value={c.id} />
                      <Field label={t("reviewNotes")} name="notes" maxLength={2000} className="min-w-64 flex-1" />
                      <Field label={t("checkExpires")} name="expiresAt" type="date" dir="ltr" />
                      <Button size="sm" name="result" value="passed">{t("pass")}</Button>
                      <Button size="sm" variant="secondary" name="result" value="failed">{t("fail")}</Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("licencesTitle")}>
          <ul className="space-y-3 text-sm">
            {r.registrations.map((x) => (
              <li key={x.id}>
                <span className="block font-medium">{x.regulatorName} · {region.of(x.countryCode)}</span>
                <bdi dir="ltr" className="font-mono">{x.registrationNumber}</bdi>{x.validTo && <span className="text-muted"> · {t("validTo", { date: formatDate(x.validTo, locale) })}</span>}
                {x.publicRegisterUrl && <a href={x.publicRegisterUrl} target="_blank" rel="noopener noreferrer nofollow" className="block text-gold-deep underline">{t("checkRegister")}</a>}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-6 text-muted">{t("checkRegisterHint")}</p>
        </Section>
        <Section title={t("countriesTitle")}>
          <ul className="divide-y divide-line text-sm">
            {r.countries.map((c) => {
              const reg = c.registrationId ? regById.get(c.registrationId) : null;
              return (
                <li key={c.id} className="space-y-2 py-3">
                  <p>{region.of(c.countryIso) ?? c.countryIso} · <span className={c.verifiedAt ? "text-success" : "text-muted"}>{c.verifiedAt ? t("approved") : t("awaitingApproval")}</span>{reg && <span className="text-muted"> · {reg.regulatorName} {reg.registrationNumber}</span>}</p>
                  {!r.isSelf && (c.verifiedAt ? (
                    <form action={act.decideCountryAction}><input type="hidden" name="back" value={back} /><input type="hidden" name="jurisdictionId" value={c.id} /><input type="hidden" name="approve" value="0" /><button className="text-xs text-danger underline">{t("withdraw")}</button></form>
                  ) : (
                    <form action={act.decideCountryAction} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="back" value={back} /><input type="hidden" name="jurisdictionId" value={c.id} /><input type="hidden" name="approve" value="1" />
                      <Field label={t("approvedUntil")} name="validTo" type="date" dir="ltr" />
                      <Button size="sm">{t("approve")}</Button>
                    </form>
                  ))}
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <Section title={t("profileTitle")}>
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <p className="whitespace-pre-wrap leading-7" dir="rtl">{bio.fa || "—"}</p>
          <p className="whitespace-pre-wrap leading-7" dir="ltr">{bio.en || "—"}</p>
        </div>
        <p className="mt-4 text-sm">{((p.specialisms ?? []) as string[]).map((s) => t(`specialisms.${s}`)).join(" · ")}</p>
        <p className="mt-2 text-sm text-muted">{r.languages.map((l) => `${lang.of(l.languageCode)} (${t(`proficiency.${l.proficiency}`)})`).join(" · ")}</p>
        {r.qualifications.length > 0 && <ul className="mt-3 text-sm">{r.qualifications.map((q) => <li key={q.id}>{q.title} · {q.institution}</li>)}</ul>}
      </Section>

      {!r.isSelf && (
        <Section title={t("decisionTitle")}>
          {p.status === "under_verification" && !checksOk && <p className="mb-4 text-sm text-muted">{t("checksFirst")}</p>}
          <form action={act.decideProfessionalAction} className="space-y-3">
            <H />
            <Field label={t("decisionNotes")} hint={t("decisionNotesHint")} name="notes" maxLength={2000} />
            <div className="flex flex-wrap gap-3">
              {(p.status === "under_verification" || p.status === "suspended") && <Button size="sm" name="decision" value="verified" disabled={!checksOk}>{t("verify")}</Button>}
              {p.status === "under_verification" && <Button size="sm" variant="secondary" name="decision" value="rejected">{t("reject")}</Button>}
              {p.status === "verified" && <Button size="sm" variant="secondary" name="decision" value="suspended">{t("suspend")}</Button>}
            </div>
          </form>
          {p.status === "verified" && can(u.roles, "professional:publish") && (
            <form action={act.publishProfessionalAction} className="mt-5 flex items-center gap-3 border-t border-line pt-4">
              <H /><input type="hidden" name="publish" value={p.isPublished ? "0" : "1"} />
              <span className="text-sm">{p.isPublished ? t("isListed") : t("notListed")}</span>
              <Button size="sm" variant={p.isPublished ? "secondary" : "primary"}>{p.isPublished ? t("unlist") : t("list")}</Button>
            </form>
          )}
        </Section>
      )}
    </div>
  );
}
