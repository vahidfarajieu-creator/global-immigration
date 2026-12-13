import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-md)] border border-line bg-paper p-6 md:p-8", className)} {...props} />;
}

export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep", className)} {...props} />;
}

export function Heading({ as: Tag = "h2", className, ...props }: HTMLAttributes<HTMLHeadingElement> & { as?: "h1" | "h2" | "h3" }) {
  const size = Tag === "h1" ? "text-4xl md:text-6xl" : Tag === "h2" ? "text-3xl md:text-4xl" : "text-xl md:text-2xl";
  return <Tag className={cn("font-[family-name:var(--font-display)] font-medium leading-tight text-balance", size, className)} {...props} />;
}

export function GoldRule({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block h-px w-16 bg-gold", className)} />;
}
