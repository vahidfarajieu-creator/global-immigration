import type { ReactNode } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { currentPrincipal } from "@/lib/server/session";
import { STAFF_ROLES } from "@/lib/rbac/roles";
import { logoutAction } from "../login/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = await currentPrincipal();
  // Pages check access themselves (layouts render in parallel); the nav is only shown when signed in.
  if (!p) return <>{children}</>;
  const t = await getTranslations("account");
  const links = [
    { href: `/${locale}/account`, label: t("nav.overview") },
    { href: `/${locale}/account/cases`, label: t("nav.cases") },
    { href: `/${locale}/account/documents`, label: t("nav.documents") },
    { href: `/${locale}/account/appointments`, label: t("nav.appointments") },
    { href: `/${locale}/account/invoices`, label: t("nav.invoices") },
    { href: `/${locale}/account/records`, label: t("nav.records") },
    { href: `/${locale}/account/privacy`, label: t("nav.privacy") },
    { href: `/${locale}/account/security`, label: t("nav.security") },
    { href: `/${locale}/account/organisation`, label: t("nav.organisation") },
    { href: `/${locale}/account/employer`, label: t("nav.employer") },
    { href: `/${locale}/account/notifications`, label: t("nav.notifications") },
    { href: `/${locale}/account/professional`, label: t("nav.professional") },
    ...(p.roles.some((r) => STAFF_ROLES.includes(r)) ? [{ href: `/${locale}/admin`, label: t("nav.admin") }] : []),
    ...(p.roles.includes("immigration_professional") ? [{ href: `/${locale}/admin/cases`, label: t("nav.myClientCases") }] : []),
  ];
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <nav className="flex flex-wrap gap-5 text-sm font-medium">
          {links.map((l) => <a key={l.href} href={l.href} className="hover:text-gold-deep">{l.label}</a>)}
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
