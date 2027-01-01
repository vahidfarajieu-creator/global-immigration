import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Eyebrow, Heading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { Flash } from "@/components/admin/flash";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { can } from "@/lib/rbac/permissions";
import { getRouteForAdmin, getVersionDetail, IntelligenceError } from "@/modules/intelligence/service";
import { ROUTE_SECTIONS, sectionText } from "@/modules/intelligence/route-content";
import { LOCALE_CODES, LOCALES, isLocale, type Locale } from "@/i18n/locales";
import { formatDate, formatMoney } from "@/i18n/format";
import * as act from "../../intel-actions";
import { listRules } from "@/modules/eligibility/service";
import { QUESTIONS } from "@/modules/eligibility/questions";

const OPERATORS = ["eq", "neq", "gt", "gte", "lt", "lte", "in", "not_in", "between", "exists"] as const;

const UUID = /^[0-9a-f-]{36}$/i;
const SOURCE_TYPES = ["legislation", "government_guidance", "government_fee_table", "official_form", "other_official"] as const;
const REQ_TYPES = ["eligibility", "document", "financial", "language", "health", "character", "other"] as const;
const loc = (o: unknown, l: string) => {
  const m = (o ?? {}) as Record<string, string>;
  return m[l] ?? m.en ?? Object.values(m)[0] ?? "";
};

export default async function AdminRoute({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale; id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; lang?: string; v?: string }>;
}) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const p = await requirePermission(locale, "route:read");
  const t = await getTranslations("intel");
  const tv = await getTranslations("verification");
  const lang: Locale = sp.lang && isLocale(sp.lang) ? sp.lang : "fa";
  const data = await asCurrentUser((tx) => getRouteForAdmin(tx, id)).catch((e) => {
    if (e instanceof IntelligenceError) notFound();
    throw e;
  });
  const selected = data.versions.find((v) => v.id === sp.v) ?? data.versions[0]!;
  const d = await asCurrentUser((tx) => getVersionDetail(tx, selected.id));
  const rules = await asCurrentUser((tx) => listRules(tx, selected.id));
  const te = await getTranslations("eligibility");
  const v = d.version;
  const isDraft = v.status === "draft";
  const back = `/${locale}/admin/routes/${id}`;
  const hidden = (
    <>
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="versionId" value={v.id} />
    </>
  );
  const canVerify = can(p.roles, "route:verify") && can(p.roles, "route:publish");
  const latest = data.versions[0]!;

  return (
    <>
      <Flash ok={sp.ok} error={sp.error} />
      <a href={`/${locale}/admin/countries/${data.country.isoCode.toLowerCase()}`} className="text-sm underline underline-offset-4">← {new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(data.country.isoCode)}</a>
      <Eyebrow className="mt-4">{t(`categories.${data.route.category}`)}</Eyebrow>
      <Heading as="h1" className="mt-2 !text-3xl">{data.route.officialName}</Heading>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label={t("versions")}>
        {data.versions.map((x) => (
          <a key={x.id} href={`?v=${x.id}&lang=${lang}`} aria-current={x.id === v.id ? "page" : undefined}
             className="rounded-full border border-line px-3 py-1 text-xs aria-[current=page]:bg-ink aria-[current=page]:text-paper">
            v{x.versionNumber} · {t(`versionStatus.${x.status}`)}
          </a>
        ))}
        {(latest.status === "published" || latest.status === "superseded" || latest.status === "withdrawn") && can(p.roles, "route:draft") && (
          <form action={act.versionTransitionAction}>
            <input type="hidden" name="back" value={back} /><input type="hidden" name="routeId" value={id} /><input type="hidden" name="op" value="next" />
            <button className="rounded-full border border-dashed border-ink px-3 py-1 text-xs">{t("newVersion")}</button>
          </form>
        )}
      </nav>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <VerificationBadge state={v.verificationStatus} label={tv(v.verificationStatus)} />
        {v.verifiedAt && <span className="text-muted">{t("verifiedOn")} {formatDate(v.verifiedAt, locale)}</span>}
        {v.effectiveFrom && <span className="text-muted">{t("effectiveFrom")} {formatDate(v.effectiveFrom, locale)}</span>}
        {!isDraft && <span className="text-muted">{t("readOnly")}</span>}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Section title={t("content")}>
            <nav className="mb-4 flex flex-wrap gap-2">
              {LOCALE_CODES.map((l) => (
                <a key={l} href={`?v=${v.id}&lang=${l}`} aria-current={l === lang ? "page" : undefined} className="rounded-full border border-line px-3 py-1 text-xs aria-[current=page]:bg-ink aria-[current=page]:text-paper">{LOCALES[l].label}</a>
              ))}
            </nav>
            <form action={act.saveContentAction} className="space-y-4" lang={lang} dir={LOCALES[lang].dir}>
              {hidden}
              <input type="hidden" name="locale" value={lang} />
              <fieldset disabled={!isDraft} className="space-y-4">
                {ROUTE_SECTIONS.map((s) => (
                  <TextArea key={s} label={t(`sections.${s}`)} name={`section_${s}`} rows={s === "overview" ? 5 : 4} defaultValue={sectionText(v.content, lang, s)} />
                ))}
                <div className="grid gap-4 md:grid-cols-2" dir="ltr">
                  <Field label={t("effectiveFrom")} name="effectiveFrom" type="date" defaultValue={v.effectiveFrom ?? ""} />
                  <Field label={t("effectiveTo")} name="effectiveTo" type="date" defaultValue={v.effectiveTo ?? ""} />
                </div>
                <Field label={t("changeSummary")} name="changeSummary" defaultValue={v.changeSummary ?? ""} />
                {isDraft && <Button size="sm">{t("save")}</Button>}
              </fieldset>
            </form>
          </Section>

          <Section title={t("requirements")}>
            <ul className="divide-y divide-line text-sm">
              {d.requirements.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div>
                    <p><strong>{t(`reqTypes.${r.type}`)}</strong> · <code dir="ltr">{r.code}</code> {r.isMandatory ? "" : `(${t("optional")})`}</p>
                    <p className="text-muted">{loc(r.description, locale)}</p>
                  </div>
                  {isDraft && <RemoveButton kind="requirement" id={r.id} back={back} label={t("remove")} />}
                </li>
              ))}
            </ul>
            {isDraft && (
              <form action={act.addRequirementAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
                {hidden}
                <Select label={t("type")} name="type">{REQ_TYPES.map((k) => <option key={k} value={k}>{t(`reqTypes.${k}`)}</option>)}</Select>
                <Field label={t("code")} name="code" required dir="ltr" pattern="[a-z0-9_]+" hint="e.g. language_test" />
                <Field label={t("descFa")} name="desc_fa" />
                <Field label={t("descEn")} name="desc_en" dir="ltr" />
                <Select label={t("source")} name="sourceId" defaultValue="">
                  <option value="">—</option>
                  {d.sources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </Select>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isMandatory" defaultChecked /> {t("mandatory")}</label>
                <div><Button size="sm">{t("add")}</Button></div>
              </form>
            )}
          </Section>

          <Section title={te("admin.title")}>
            <p className="mb-3 text-sm leading-7 text-muted">{te("admin.intro")}</p>
            <ul className="divide-y divide-line text-sm">
              {rules.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div>
                    <p><code dir="ltr">{r.groupKey}</code> · {te(`q.${r.answerKey}.label`)} <strong>{te(`ops.${r.operator}`)}</strong> <code dir="ltr">{JSON.stringify(r.value)}</code> {r.isBlocking ? "" : `(${te("admin.nonBlocking")})`}</p>
                    <p className="text-muted">{loc(r.explanation, locale)}</p>
                  </div>
                  {isDraft && (
                    <form action={act.removeRuleAction}>
                      <input type="hidden" name="back" value={back} /><input type="hidden" name="id" value={r.id} />
                      <button className="text-xs text-danger underline underline-offset-4">{t("remove")}</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {isDraft && (
              <form action={act.addRuleAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
                {hidden}
                <Select label={te("admin.question")} name="answerKey">{QUESTIONS.map((q) => <option key={q.key} value={q.key}>{te(`q.${q.key}.label`)}</option>)}</Select>
                <Select label={te("admin.operator")} name="operator">{OPERATORS.map((o) => <option key={o} value={o}>{te(`ops.${o}`)}</option>)}</Select>
                <Field label={te("admin.value")} name="value" dir="ltr" hint={te("admin.valueHint")} />
                <Field label={te("admin.group")} name="groupKey" dir="ltr" defaultValue="default" pattern="[a-z0-9_]+" hint={te("admin.groupHint")} />
                <Field label={te("admin.explFa")} name="expl_fa" />
                <Field label={te("admin.explEn")} name="expl_en" dir="ltr" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isBlocking" defaultChecked /> {te("admin.blocking")}</label>
                <div><Button size="sm">{t("add")}</Button></div>
              </form>
            )}
          </Section>

          <Section title={t("fees")}>
            <ul className="divide-y divide-line text-sm">
              {d.fees.map((f) => (
                <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div>
                    <p><strong>{loc(f.label, locale)}</strong> · {formatMoney(f.amount, f.currency, locale)} · {f.appliesTo}</p>
                    <p className="text-muted">{t("effectiveFrom")} {formatDate(f.effectiveFrom, locale)} · {t("source")}: {d.sources.find((s) => s.id === f.sourceId)?.title}</p>
                  </div>
                  {isDraft && <RemoveButton kind="fee" id={f.id} back={back} label={t("remove")} />}
                </li>
              ))}
            </ul>
            {isDraft && (
              d.sources.length === 0 ? <p className="mt-2 text-sm text-muted">{t("feeNeedsSource")}</p> : (
                <form action={act.addFeeAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
                  {hidden}
                  <Field label={t("labelFa")} name="label_fa" />
                  <Field label={t("labelEn")} name="label_en" dir="ltr" />
                  <Field label={t("amount")} name="amount" required dir="ltr" inputMode="decimal" pattern="\d{1,12}(\.\d{1,2})?" />
                  <Field label={t("currency")} name="currency" required dir="ltr" maxLength={3} defaultValue={data.country.defaultCurrency} />
                  <Field label={t("appliesTo")} name="appliesTo" dir="ltr" defaultValue="main_applicant" />
                  <Field label={t("effectiveFrom")} name="effectiveFrom" type="date" required dir="ltr" />
                  <Select label={t("source")} name="sourceId" required>{d.sources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select>
                  <div className="self-end"><Button size="sm">{t("add")}</Button></div>
                </form>
              )
            )}
          </Section>
        </div>

        <aside className="space-y-6">
          <Section title={t("sources")}>
            <ul className="space-y-4 text-sm">
              {d.sources.map((s) => (
                <li key={s.id} className="border-b border-line pb-3">
                  <p className="font-medium">{s.title}</p>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-gold-deep underline" dir="ltr">{s.url}</a>
                  <p className="text-xs text-muted">{t(`sourceTypes.${s.type}`)} · {s.publisher}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <VerificationBadge state={s.verificationStatus} label={tv(s.verificationStatus)} />
                    {can(p.roles, "source:verify") && s.verificationStatus !== "verified" && v.status !== "superseded" && (
                      <form action={act.verifySourceAction}>
                        <input type="hidden" name="back" value={back} /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="decision" value="verified" />
                        <Button size="sm" variant="secondary">{t("verify")}</Button>
                      </form>
                    )}
                    {isDraft && <RemoveButton kind="source" id={s.id} back={back} label={t("remove")} />}
                  </div>
                </li>
              ))}
            </ul>
            {isDraft && can(p.roles, "source:manage") && (
              <form action={act.addSourceAction} className="mt-4 space-y-3">
                {hidden}
                <Field label={t("sourceTitle")} name="title" required />
                <Field label={t("officialUrl")} name="url" type="url" required dir="ltr" placeholder="https://" />
                <Field label={t("publisher")} name="publisher" required />
                <Select label={t("type")} name="type">{SOURCE_TYPES.map((k) => <option key={k} value={k}>{t(`sourceTypes.${k}`)}</option>)}</Select>
                <Button size="sm">{t("addSource")}</Button>
              </form>
            )}
          </Section>

          <Section title={t("workflow")}>
            {isDraft && (
              <form action={act.versionTransitionAction}>
                {hidden}<input type="hidden" name="op" value="submit" />
                <Button size="sm">{t("submit")}</Button>
                <p className="mt-2 text-xs text-muted">{t("submitHint")}</p>
              </form>
            )}
            {v.status === "in_review" && (canVerify ? (
              <form action={act.versionTransitionAction} className="space-y-3">
                {hidden}
                <TextArea label={t("reviewNotes")} name="notes" rows={3} />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" name="op" value="publish" disabled={v.createdBy === p.userId}>{t("verifyPublish")}</Button>
                  <Button size="sm" variant="secondary" name="op" value="reject">{t("reject")}</Button>
                </div>
                {v.createdBy === p.userId && <p className="text-xs text-warning">{t("cannotVerifyOwn")}</p>}
                <p className="text-xs text-muted">{t("publishHint")}</p>
              </form>
            ) : <p className="text-sm text-muted">{t("awaitingReview")}</p>)}
            {(v.status === "published" || v.status === "superseded") && <p className="text-sm text-muted">{t("frozenHint")}</p>}
            {d.reviews.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-3 text-xs">
                {d.reviews.map((r) => (
                  <li key={r.id}><strong>{tv(r.decision)}</strong> · {formatDate(r.reviewedAt, locale, { dateStyle: "medium", timeStyle: "short" })}{r.notes ? ` · ${r.notes}` : ""}</li>
                ))}
              </ul>
            )}
          </Section>
        </aside>
      </div>
    </>
  );
}

function RemoveButton({ kind, id, back, label }: { kind: string; id: string; back: string; label: string }) {
  return (
    <form action={act.removeItemAction}>
      <input type="hidden" name="back" value={back} /><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
      <button className="text-xs text-danger underline underline-offset-4">{label}</button>
    </form>
  );
}
