import { cn } from "@/lib/cn";

export type VerificationState = "unverified" | "in_review" | "verified" | "outdated" | "rejected";

const styles: Record<VerificationState, string> = {
  verified: "border-success/30 bg-success/10 text-success",
  in_review: "border-warning/30 bg-warning/10 text-warning",
  unverified: "border-line bg-warm text-muted",
  outdated: "border-danger/30 bg-danger/10 text-danger",
  rejected: "border-danger/30 bg-danger/10 text-danger",
};

/** Shows the verification state of legal content. Labels are passed in already translated. */
export function VerificationBadge({ state, label, className, onDark = false }: { state: VerificationState; label: string; className?: string; onDark?: boolean }) {
  const badge = (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium", styles[state], !onDark && className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
  // The tints are translucent, so on a dark background they need white behind them.
  return onDark ? <span className={cn("inline-flex rounded-full bg-paper", className)}>{badge}</span> : badge;
}
