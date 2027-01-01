import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section, Select } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { ASSIGNABLE_ROLES, canGrant, getUserForAdmin, AdminError } from "@/modules/identity/admin";
import { accountErrors } from "../../../account/errors";
import { grantRoleAction, revokeRoleAction, userStatusAction } from "../../people-actions";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function UserPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale, id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  setRequestLocale(locale);
  const p = await requirePermission(locale, "user:manage");
  const t = await getTranslations("people");
  const tr = await getTranslations("roles");
  const u = await asCurrentUser((tx) => getUserForAdmin(tx, { userId: p.userId, roles: p.roles }, id)).catch((e) => {
    if (e instanceof AdminError) notFound();
    throw e;
  });
  const self = u.id === p.userId;
  const back = `/${locale}/admin/users/${u.id}`;
  const grantable = ASSIGNABLE_ROLES.filter((r) => canGrant(p.roles, r) && !u.roles.some((x) => x.key === r && !x.organisationId));
  const errors = { ...(await accountErrors()), forbidden: t("forbidden") };
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={t("saved")} />
      <a href={`/${locale}/admin/users`} className="text-sm text-muted underline">← {t("users")}</a>
      <div>
        <h1 dir="ltr" className="text-start font-[family-name:var(--font-display)] text-3xl">{u.email}</h1>
        <p className="mt-2 text-sm text-muted">
          {u.displayName ?? "—"} · {t(`userStatus.${u.status}`)} · {t("mfa")}: {u.mfaEnabled ? t("yes") : t("no")} · {t("created")} {formatDate(u.createdAt, locale)}
        </p>
      </div>
      {self && <p className="rounded-[var(--radius-sm)] border border-gold/40 bg-[#fdf9ef] p-3 text-sm">{t("selfNote")}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("roles")}>
          <ul className="divide-y divide-line border-y border-line">
            {u.roles.map((r) => (
              <li key={`${r.key}-${r.organisationId}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>{tr(r.key)}{r.orgName && <span className="text-muted"> · {r.orgName}</span>}</span>
                {!self && !r.organisationId && canGrant(p.roles, r.key) && (
                  <form action={revokeRoleAction}>
                    <input type="hidden" name="back" value={back} /><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="role" value={r.key} />
                    <button className="text-xs text-danger underline underline-offset-4">{t("revoke")}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {!self && grantable.length > 0 && (
            <form action={grantRoleAction} className="mt-4 flex items-end gap-3">
              <input type="hidden" name="back" value={back} /><input type="hidden" name="userId" value={u.id} />
              <div className="flex-1"><Select label={t("addRole")} name="role">{grantable.map((r) => <option key={r} value={r}>{tr(r)}</option>)}</Select></div>
              <Button size="sm">{t("grant")}</Button>
            </form>
          )}
          <p className="mt-4 text-xs leading-6 text-muted">{t("rolesHint")}</p>
        </Section>
        <Section title={t("accountStatus")}>
          <p className="mb-4 text-sm text-muted">{t("statusHint")}</p>
          {!self && (
            <form action={userStatusAction}>
              <input type="hidden" name="back" value={back} /><input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="status" value={u.status === "suspended" ? "active" : "suspended"} />
              <Button size="sm" variant="secondary">{u.status === "suspended" ? t("reactivate") : t("suspend")}</Button>
            </form>
          )}
        </Section>
      </div>
    </div>
  );
}
