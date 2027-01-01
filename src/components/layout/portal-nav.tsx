import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export type PortalLink = { href: string; label: string; icon: string };

/**
 * Shared frame for the signed-in areas: a side menu on large screens and a fold-out menu on phones.
 * Groups with no links are left out, so each role only sees what it can open.
 */
export function PortalFrame({ title, email, groups, signOut, menuLabel, children }: {
  title: string; email: string; groups: { label?: string; links: PortalLink[] }[]; signOut: ReactNode; menuLabel: string; children: ReactNode;
}) {
  const list = (
    <div className="space-y-5">
      {groups.filter((g) => g.links.length > 0).map((g, i) => (
        <div key={g.label ?? i}>
          {g.label && <p className="mb-1 px-3 text-xs font-semibold text-muted">{g.label}</p>}
          <ul>
            {g.links.map((l) => (
              <li key={l.href}><a href={l.href} className="flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium hover:bg-sky"><Icon name={l.icon} className="h-5 w-5 shrink-0 text-gold-deep" />{l.label}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
  return (
    <>
      <div className="hero-bg text-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 md:px-8">
          <div className="min-w-0"><p className="text-xl font-bold">{title}</p><p className="truncate text-sm text-white/70" dir="ltr">{email}</p></div>
          {signOut}
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <nav aria-label={title} className="hidden lg:block"><div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[var(--radius-md)] border border-line bg-paper p-3 shadow-sm">{list}</div></nav>
        <details className="group mb-6 rounded-[var(--radius-md)] border border-line bg-paper shadow-sm lg:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold [&::-webkit-details-marker]:hidden"><Icon name="menu" className="h-5 w-5 text-gold-deep" />{menuLabel}</summary>
          <nav aria-label={title} className="border-t border-line p-3">{list}</nav>
        </details>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
