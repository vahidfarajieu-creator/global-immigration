import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { roles, userRoles, users } from "@/db/schema";
import { Eyebrow, Heading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { Flash } from "@/components/admin/flash";
import { Section, Select, TextArea } from "@/components/admin/inputs";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { can } from "@/lib/rbac/permissions";
import { getCountryForAdmin, IntelligenceError, ROUTE_CATEGORIES } from "@/modules/intelligence/service";
import { LOCALE_CODES, LOCALES, isLocale, type Locale } from "@/i18n/locales";
import { formatDate } from "@/i18n/format";
import * as act from "../../intel-actions";

export default async function AdminCountry({ params, searchParams }: { params: Promise<{ locale: Locale; iso: string }>; searchParams: Promise<{ ok?: string; error?: string; lang?: string }> }) {
  const { locale, iso } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  if (!/^[a-z]{2}$/.test(iso)) notFound();
  const p = await requirePermission(locale, "route:read");
  const t = await getTranslations("intel");
  const tv = await getTranslations("verification");
  const editLang: Locale = sp.lang && isLocale(sp.lang) ? sp.lang : "fa";
  const data = await asCurrentUser((tx) => getCountryForAdmin(tx, iso)).catch((e) => {
    if (e instanceof IntelligenceError) notFound();
    throw e;
  });
  const reviewers = await asCurrentUser((tx) =>
    tx.selectDistinct({ id: users.id, email: users.email }).from(users).innerJoin(userRoles, eq(userRoles.userId, users.id)).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(roles.key, "compliance_admin")),
  );
  const c = data.country;
  const name = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" }).of(c.isoCode);
  const back = `/${locale}/admin/countries/${iso}`;
  const profile = (c.profile ?? {}) as Record<string, { summary?: string }>;
  const canVerify = can(p.roles, "route:verify");
  const canSources = can(p.roles, "source:manage");

  return (
    <>
      <Flash ok={sp.ok} error={sp.error} />
      <Eyebrow>{c.isoCode}</Eyebrow>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <Heading as="h1" className="!text-3xl">{name}</Heading>
        <VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} />
      </div>
      <p className="mt-2 text-sm text-muted">{t("lastReviewed")}: {c.lastReviewedAt ? formatDate(c.lastReviewedAt, locale) : "—"}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Section title={t("profile")}>
          <nav className="mb-4 flex flex-wrap gap-2">
            {LOCALE_CODES.map((l) => (
              <a key={l} href={`?lang=${l}`} aria-current={l === editLang ? "page" : undefined} className="rounded-full border border-line px-3 py-1 text-xs aria-[current=page]:bg-ink aria-[current=page]:text-paper">{LOCALES[l].label}</a>
            ))}
          </nav>
          <form action={act.updateCountryAction} className="space-y-4">
            <input type="hidden" name="iso" value={c.isoCode} />
            <input type="hidden" name="locale" value={editLang} />
            <input type="hidden" name="back" value={back} />
            <TextArea label={t("summary")} name="summary" rows={6} defaultValue={profile[editLang]?.summary ?? ""} hint={t("summaryHint")} dir={LOCALES[editLang].dir} />
            <Button size="sm" disabled={!can(p.roles, "country:manage")}>{t("save")}</Button>
          </form>
        </Section>

        <Section title={t("verificationTitle")}>
          {canVerify ? (
            <form action={act.countryVerificationAction} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="iso" value={c.isoCode} />
              <input type="hidden" name="back" value={back} />
              <Select label={t("status")} name="status" defaultValue={c.verificationStatus}>
                {(["in_review", "verified", "outdated", "rejected"] as const).map((s) => <option key={s} value={s}>{tv(s)}</option>)}
              </Select>
              <Button size="sm">{t("save")}</Button>
            </form>
          ) : <p className="text-sm text-muted">{t("complianceOnly")}</p>}
          <div className="mt-6 border-t border-line pt-4">
            <p className="text-sm font-medium">{t("advice")}: {c.adviceEnabled ? t("on") : t("off")}</p>
            <p className="mt-1 text-xs text-muted">{t("adviceHint")}</p>
            {can(p.roles, "country:enable_advice") && (
              <form action={act.adviceAction} className="mt-3">
                <input type="hidden" name="iso" value={c.isoCode} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="enabled" value={c.adviceEnabled ? "0" : "1"} />
                <Button size="sm" variant="secondary">{c.adviceEnabled ? t("disableAdvice") : t("enableAdvice")}</Button>
              </form>
            )}
          </div>
          <p className="mt-6 text-xs text-muted">{t("reviewers")}: <span dir="ltr">{reviewers.map((r) => r.email).join(", ") || "—"}</span></p>
        </Section>
      </div>

      <div className="mt-6">
        <Section title={t("authorities")}>
          <ul className="divide-y divide-line">
            {data.authorities.map((a) => {
              const n = a.name as Record<string, string>;
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium">{n[locale] ?? n.en ?? Object.values(n)[0]}</p>
                    <a href={a.officialUrl} target="_blank" rel="noopener noreferrer" className="break-all text-gold-deep underline" dir="ltr">{a.officialUrl}</a>
                    {!a.urlDomainVerified && <p className="text-xs text-warning">{t("domainUnrecognised")}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <VerificationBadge state={a.verificationStatus} label={tv(a.verificationStatus)} />
                    {can(p.roles, "source:verify") && a.verificationStatus !== "verified" && (
                      <form action={act.verifyAuthorityAction}>
                        <input type="hidden" name="id" value={a.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="decision" value="verified" />
                        <Button size="sm" variant="secondary">{t("verify")}</Button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {canSources && (
            <form action={act.addAuthorityAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-3">
              <input type="hidden" name="iso" value={c.isoCode} /><input type="hidden" name="back" value={back} />
              <Field label={t("nameFa")} name="name_fa" />
              <Field label={t("nameEn")} name="name_en" dir="ltr" />
              <Field label={t("officialUrl")} name="officialUrl" type="url" required dir="ltr" placeholder="https://" />
              <div><Button size="sm">{t("addAuthority")}</Button></div>
            </form>
          )}
        </Section>
      </div>

      <div className="mt-6">
        <Section title={t("routes")}>
          {data.routes.length === 0 && <p className="text-sm text-muted">{t("noRoutes")}</p>}
          <ul className="divide-y divide-line">
            {data.routes.map((r) => {
              const latest = r.versions[0];
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <a href={`/${locale}/admin/routes/${r.id}`} className="font-medium underline underline-offset-4">{r.officialName}</a>
                  <span className="text-muted">{t(`categories.${r.category}`)} · v{latest?.versionNumber} · {latest ? t(`versionStatus.${latest.status}`) : ""}</span>
                </li>
              );
            })}
          </ul>
          {can(p.roles, "route:draft") && (
            <form action={act.createRouteAction} className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-2">
              <input type="hidden" name="iso" value={c.isoCode} /><input type="hidden" name="back" value={back} /><input type="hidden" name="uiLocale" value={locale} />
              <Field label={t("officialName")} name="officialName" required hint={t("officialNameHint")} />
              <Field label={t("slug")} name="slug" required dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
              <Select label={t("category")} name="category">{ROUTE_CATEGORIES.map((k) => <option key={k} value={k}>{t(`categories.${k}`)}</option>)}</Select>
              <Select label={t("authority")} name="authorityId" defaultValue="">
                <option value="">—</option>
                {data.authorities.map((a) => <option key={a.id} value={a.id}>{(a.name as Record<string, string>)[locale] ?? (a.name as Record<string, string>).en}</option>)}
              </Select>
              <div><Button size="sm">{t("createRoute")}</Button></div>
            </form>
          )}
        </Section>
      </div>
    </>
  );
}
