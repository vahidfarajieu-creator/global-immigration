import { getTranslations, setRequestLocale } from "next-intl/server";
import { Heading } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { asCurrentUser } from "@/lib/server/db-context";
import { can } from "@/lib/rbac/permissions";
import { requirePermission } from "@/lib/server/session";
import * as cms from "@/modules/content/service";
import { LOCALES, type Locale } from "@/i18n/locales";

export default async function ContentList({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requirePermission(locale, "content:draft", "content:publish");
  const t = await getTranslations("admin");
  const items = await asCurrentUser((tx) => cms.listForAdmin(tx, { userId: p.userId, roles: p.roles }));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" className="!text-3xl">{t("content")}</Heading>
        {can(p.roles, "content:draft") && <a href={`/${locale}/admin/content/new`} className={buttonClass("primary", "sm")}>{t("newArticle")}</a>}
      </div>
      {items.length === 0 ? (
        <p className="mt-8 text-muted">{t("noContent")}</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-[var(--radius-md)] border border-line bg-paper">
          <table className="w-full text-sm">
            <thead className="bg-warm text-start text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t("type")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("slug")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("languages")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3">{t(`types.${a.type}`)}</td>
                  <td className="px-4 py-3"><a className="underline underline-offset-4" href={`/${locale}/admin/content/${a.id}`} dir="ltr">{a.slug}</a></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {a.versions.length === 0 && <span className="text-muted">—</span>}
                      {a.versions.map((v) => (
                        <span key={v.id} className="rounded-full border border-line px-2 py-0.5 text-xs">
                          {LOCALES[v.locale as Locale]?.label ?? v.locale} · v{v.versionNumber} · {t(`status.${v.status}`)}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
