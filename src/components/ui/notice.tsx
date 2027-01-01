import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

/** Legal disclaimer / pending-integration notice. Used wherever an outcome could be mistaken for advice. */
export function Notice({ tone = "info", title, children, className }: { tone?: "info" | "warning"; title: string; children: ReactNode; className?: string }) {
  const warn = tone === "warning";
  return (
    <aside
      role="note"
      className={cn("flex gap-4 rounded-[var(--radius-md)] border p-5 text-sm", warn ? "border-gold/40 bg-[#fdf9ef]" : "border-line bg-paper", className)}
    >
      <Icon name={warn ? "alert" : "info"} className={cn("mt-0.5 h-9 w-9 shrink-0 rounded-full p-2", warn ? "bg-gold/20 text-gold-deep" : "bg-sky text-ink")} />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <div className="mt-1 leading-7 text-muted">{children}</div>
      </div>
    </aside>
  );
}

/** Friendly empty state for lists that have nothing published yet. */
export function EmptyState({ icon = "info", title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl rounded-[24px] border border-line bg-paper px-6 py-12 text-center shadow-sm">
      <Icon name={icon} className="mx-auto h-16 w-16 rounded-2xl bg-ink p-4 text-gold" />
      <p className="mt-6 text-lg font-bold">{title}</p>
      {children && <div className="mt-2 leading-8 text-muted">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
