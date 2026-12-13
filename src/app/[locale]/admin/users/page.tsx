import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { searchUsers } from "@/modules/identity/admin";

export default async function UsersPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q = "" } = await searchParams;
  setRequestLocale(locale);
  const p = await requirePermission(locale, "user:manage");
  const t = await getTranslations("people");
  const tr = await getTranslations("roles");
  const rows = await asCurrentUser((tx) => searchUsers(tx, { userId: p.userId, roles: p.roles }, q));
  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("users")}</h1>
      <form className="flex gap-3" role="search">
        <input name="q" defaultValue={q} dir="ltr" placeholder={t("searchEmail")} aria-label={t("searchEmail")} className="h-11 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3" />
        <button className="h-11 rounded-[var(--radius-sm)] bg-ink px-5 text-sm text-paper">{t("search")}</button>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted"><tr>
            <th className="py-2 text-start font-medium">{t("email")}</th><th className="py-2 text-start font-medium">{t("roles")}</th>
            <th className="py-2 text-start font-medium">{t("status")}</th><th className="py-2 text-start font-medium">{t("mfa")}</th>
            <th className="py-2 text-start font-medium">{t("lastLogin")}</th>
          </tr></thead>
          <tbody className="divide-y divide-line border-y border-line">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="py-3"><a dir="ltr" className="text-gold-deep underline" href={`/${locale}/admin/users/${u.id}`}>{u.email}</a>{u.displayName && <span className="ms-2 text-muted">{u.displayName}</span>}</td>
                <td className="py-3">{u.roles.map((r) => tr(r)).join("، ")}</td>
                <td className="py-3">{t(`userStatus.${u.status}`)}</td>
                <td className="py-3">{u.mfaEnabled ? t("yes") : t("no")}</td>
                <td className="py-3 text-muted">{u.lastLoginAt ? formatDate(u.lastLoginAt, locale, { dateStyle: "medium" }) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-4 text-muted">{t("noUsers")}</p>}
      </div>
    </div>
  );
}
