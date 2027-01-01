import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Select({ label, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <select className="h-12 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base font-normal focus:border-gold" {...p}>{children}</select>
    </label>
  );
}

export function TextArea({ label, hint, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <textarea className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold" {...p} />
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
