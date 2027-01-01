import type { ReactNode } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { currentPrincipal } from "@/lib/server/session";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import { PortalFrame } from "@/components/layout/portal-nav";
import { logoutAction } from "../login/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = await currentPrincipal();
  // Pages check access themselves (layouts render in parallel); the nav is only shown when signed in.
  if (!p) return <>{children}</>;
  const t = await getTranslations("account");
  const l = (path: string, key: string, icon: string) => ({ href: `/${locale}/account${path}`, label: t(`nav.${key}`), icon });
  const groups = [
    { links: [l("", "overview", "home"), l("/messages", "messages", "chat")] },
    { label: t("nav.groupCases"), links: [l("/cases", "cases", "briefcase"), l("/documents", "documents", "source"), l("/checklist", "checklist", "check"), l("/appointments", "appointments", "calendar"), l("/invoices", "invoices", "coins"), l("/notifications", "notifications", "info")] },
    { label: t("nav.groupMe"), links: [l("/records", "records", "passport"), l("/privacy", "privacy", "shield"), l("/security", "security", "lock")] },
    {
      label: t("nav.groupWork"),
      links: [
        l("/organisation", "organisation", "home"), l("/employer", "employer", "family"), l("/professional", "professional", "scales"),
        ...(p.roles.includes("immigration_professional") ? [l("/business", "business", "chart")] : []),
        ...(p.roles.includes("immigration_professional") ? [{ href: `/${locale}/admin/cases`, label: t("nav.myClientCases"), icon: "briefcase" }] : []),
        ...(p.roles.some((r) => STAFF_ROLES.includes(r)) ? [{ href: `/${locale}/admin`, label: t("nav.admin"), icon: "chart" }] : []),
      ],
    },
  ];
  return (
    <PortalFrame
      title={t("nav.title")} email={p.email} groups={groups} menuLabel={t("nav.menu")}
      signOut={
        <form action={logoutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button className="h-10 rounded-full border border-white/30 px-5 text-sm font-medium hover:border-gold hover:text-gold-light">{t("signOut")}</button>
        </form>
      }
    >
      {children}
    </PortalFrame>
  );
}
