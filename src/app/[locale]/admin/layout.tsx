import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PortalFrame, type PortalLink } from "@/components/layout/portal-nav";
import { currentPrincipal } from "@/lib/server/session";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import { can, type Permission } from "@/lib/rbac/permissions";
import { logoutAction } from "../login/actions";
import { isFinanceDesk } from "./access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = await currentPrincipal();
  if (!p) redirect(`/${locale}/login`);
  const staff = p.roles.some((r) => STAFF_ROLES.includes(r));
  // Verified professionals use the case pages here; every other page checks staff access itself.
  if (!staff && !p.roles.includes("immigration_professional")) redirect(`/${locale}/forbidden`);
  const t = await getTranslations("ops");
  const ta = await getTranslations("admin");
  const has = (...perms: Permission[]) => perms.some((x) => can(p.roles, x));
  const l = (on: boolean, path: string, key: string, icon: string): PortalLink[] => (on ? [{ href: `/${locale}/admin${path}`, label: t(`nav.${key}`), icon }] : []);
  const finance = isFinanceDesk(p.roles);
  const groups = [
    { links: [...l(staff, "", "home", "home"), ...l(staff && has("case:read:any", "appointment:manage"), "/messages", "messages", "chat")] },
    { label: t("nav.gClients"), links: [
      ...l(has("client:read:any"), "/clients", "clients", "user"), ...l(has("case:read:any", "case:read:assigned"), "/cases", "cases", "briefcase"),
      ...l(has("appointment:manage"), "/appointments", "appointments", "calendar"), ...l(has("document:read:any"), "/documents", "documents", "source"), ...l(has("user:manage"), "/enquiries", "enquiries", "mail"),
    ] },
    { label: t("nav.gContent"), links: [
      ...l(has("content:draft", "content:publish"), "/content", "content", "news"), ...l(staff && has("route:read"), "/countries", "countries", "globe"), ...l(staff && has("route:draft", "route:verify"), "/sources", "sources", "book"),
      ...l(has("translation:manage"), "/translations", "translations", "chat"), ...l(has("route:draft", "translation:manage", "ai:use:case:assigned"), "/assistants", "assistants", "star"),
    ] },
    { label: t("nav.gPeople"), links: [...l(has("professional:verify"), "/professionals", "professionals", "scales"), ...l(has("org:verify"), "/organisations", "organisations", "home"), ...l(has("user:manage"), "/users", "users", "family")] },
    { label: t("nav.gMoney"), links: [
      ...l(finance, "/invoices", "invoices", "coins"), ...l(finance, "/refunds", "refunds", "refresh"), ...l(finance, "/reconciliation", "reconciliation", "check"),
      ...l(has("commission:manage"), "/commissions", "commissions", "chart"), ...l(has("subscription:manage"), "/prices", "prices", "star"), ...l(has("subscription:manage"), "/subscriptions", "subscriptions", "refresh"),
    ] },
    { label: t("nav.gOversight"), links: [
      ...l(has("report:read"), "/reports", "reports", "chart"), ...l(has("compliance:manage"), "/compliance", "compliance", "shield"), ...l(has("data_request:handle"), "/data-requests", "dataRequests", "passport"),
      ...l(has("ai:review"), "/ai-review", "aiReview", "check"), ...l(has("ai:configure"), "/ai", "ai", "star"), ...l(has("audit:read"), "/audit", "audit", "clock"), ...l(has("security:monitor"), "/security", "security", "lock"),
      ...l(has("notification:manage"), "/emails", "emails", "mail"), ...l(has("settings:manage"), "/settings", "settings", "menu"),
    ] },
    { label: t("nav.gMe"), links: [{ href: `/${locale}/account`, label: t("nav.account"), icon: "user" }] },
  ];
  return (
    <PortalFrame
      title={t("staffArea")} email={p.email} groups={groups} menuLabel={t("menu")}
      signOut={
        <form action={logoutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button className="h-10 rounded-full border border-white/30 px-5 text-sm font-medium hover:border-gold hover:text-gold-light">{ta("signOut")}</button>
        </form>
      }
    >
      {children}
    </PortalFrame>
  );
}
