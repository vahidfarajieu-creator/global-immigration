import type { InputHTMLAttributes } from "react";
import { useId } from "react";
import { cn } from "@/lib/cn";

export function Field({ label, hint, error, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={hint || error ? `${id}-d` : undefined}
        className="h-12 rounded-[var(--radius-sm)] border border-line bg-paper px-4 text-base outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15 aria-[invalid=true]:border-danger"
        {...props}
      />
      {(hint || error) && <p id={`${id}-d`} className={cn("text-xs", error ? "text-danger" : "text-muted")}>{error ?? hint}</p>}
    </div>
  );
}
