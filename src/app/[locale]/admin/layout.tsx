import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { currentPrincipal } from "@/lib/server/session";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import { can } from "@/lib/rbac/permissions";
import { logoutAction } from "../login/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = await currentPrincipal();
  if (!p) redirect(`/${locale}/login`);
  const staff = p.roles.some((r) => STAFF_ROLES.includes(r));
  // Verified professionals use the case pages here; every other page checks staff access itself.
  if (!staff && !p.roles.includes("immigration_professional")) redirect(`/${locale}/forbidden`);
  const t = await getTranslations("admin");
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <nav className="flex flex-wrap gap-5 text-sm font-medium">
          {staff && <a href={`/${locale}/admin`} className="hover:text-gold-deep">{t("dashboard")}</a>}
          {(can(p.roles, "case:read:any") || can(p.roles, "case:read:assigned")) && <a href={`/${locale}/admin/cases`} className="hover:text-gold-deep">{t("cases")}</a>}
          {staff && <a href={`/${locale}/admin/content`} className="hover:text-gold-deep">{t("content")}</a>}
          {staff && <a href={`/${locale}/admin/countries`} className="hover:text-gold-deep">{t("countries")}</a>}
          {staff && <a href={`/${locale}/admin/enquiries`} className="hover:text-gold-deep">{t("enquiries")}</a>}
          {can(p.roles, "professional:verify") && <a href={`/${locale}/admin/professionals`} className="hover:text-gold-deep">{t("professionals")}</a>}
          {can(p.roles, "org:verify") && <a href={`/${locale}/admin/organisations`} className="hover:text-gold-deep">{t("organisations")}</a>}
          {can(p.roles, "data_request:handle") && <a href={`/${locale}/admin/data-requests`} className="hover:text-gold-deep">{t("dataRequests")}</a>}
          {(can(p.roles, "invoice:manage") || p.roles.includes("platform_admin")) && <a href={`/${locale}/admin/invoices`} className="hover:text-gold-deep">{t("invoices")}</a>}
          {can(p.roles, "ai:review") && <a href={`/${locale}/admin/ai-review`} className="hover:text-gold-deep">{t("aiReview")}</a>}
          {can(p.roles, "user:manage") && <a href={`/${locale}/admin/users`} className="hover:text-gold-deep">{t("users")}</a>}
          <a href={`/${locale}/account`} className="hover:text-gold-deep">{t("myAccount")}</a>
        </nav>
        <form action={logoutAction} className="flex items-center gap-3 text-sm text-muted">
          <span dir="ltr">{p.email}</span>
          <input type="hidden" name="locale" value={locale} />
          <button className="underline underline-offset-4 hover:text-ink">{t("signOut")}</button>
        </form>
      </div>
      {children}
    </div>
  );
}
