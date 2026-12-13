import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Legal disclaimer / pending-integration notice. Used wherever an outcome could be mistaken for advice. */
export function Notice({ tone = "info", title, children, className }: { tone?: "info" | "warning"; title: string; children: ReactNode; className?: string }) {
  return (
    <aside
      role="note"
      className={cn(
        "border-s-2 bg-paper p-4 text-sm",
        tone === "warning" ? "border-warning" : "border-gold",
        className,
      )}
    >
      <p className="font-semibold">{title}</p>
      <div className="mt-1 text-muted">{children}</div>
    </aside>
  );
}
