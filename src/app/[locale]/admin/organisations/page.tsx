import { getTranslations, setRequestLocale } from "next-intl/server";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { listOrganisations } from "@/modules/identity/admin";
import { accountErrors } from "../../account/errors";
import { decideOrganisationAction } from "../people-actions";

export default async function OrganisationsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requirePermission(locale, "org:verify");
  const t = await getTranslations("people");
  const ta = await getTranslations("account");
  const rows = await asCurrentUser((tx) => listOrganisations(tx, { userId: p.userId, roles: p.roles }));
  const back = `/${locale}/admin/organisations`;
  const errors = { ...(await accountErrors()), forbidden: t("forbidden") };
  const decide = (orgId: string, decision: string, label: string, variant: "primary" | "secondary" = "secondary") => (
    <form action={decideOrganisationAction}>
      <input type="hidden" name="back" value={back} /><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="decision" value={decision} />
      <Button size="sm" variant={variant}>{label}</Button>
    </form>
  );
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={t("saved")} />
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("organisations")}</h1>
      <p className="text-sm leading-7 text-muted">{t("orgHint")}</p>
      {rows.length === 0 ? <p className="text-muted">{t("noOrgs")}</p> : (
        <ul className="space-y-4">
          {rows.map((o) => (
            <li key={o.id} className="rounded-[var(--radius-md)] border border-line bg-paper p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <p className="text-base font-semibold">{o.legalName}{o.tradingName && <span className="font-normal text-muted"> ({o.tradingName})</span>}</p>
                  <p className="text-muted">{ta(`org.types.${o.type}`)} · <bdi>{o.countryCode}</bdi> · {t("regNo")}: <bdi>{o.registrationNumber ?? "—"}</bdi></p>
                  <p className="text-muted">{t("owner")}: <bdi>{o.ownerEmail ?? "—"}</bdi> · {formatDate(o.createdAt, locale)}</p>
                  <p><strong>{ta(`org.status.${o.status}`)}</strong>{o.verifiedAt && <span className="text-muted"> · {formatDate(o.verifiedAt, locale)}</span>}</p>
                </div>
                <div className="flex gap-2">
                  {o.status === "pending_verification" && <>{decide(o.id, "verified", t("verifyOrg"), "primary")}{decide(o.id, "rejected", t("rejectOrg"))}</>}
                  {o.status === "verified" && decide(o.id, "suspended", t("suspendOrg"))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
