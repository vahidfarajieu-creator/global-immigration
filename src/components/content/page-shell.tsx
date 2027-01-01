import type { ReactNode } from "react";
import { GoldRule, Heading } from "@/components/ui/card";

export function PageHero({ eyebrow, title, lead, media, children }: { eyebrow?: string; title: string; lead?: string | null; media?: ReactNode; children?: ReactNode }) {
  return (
    <section className="hero-bg relative overflow-hidden text-paper">
      <svg aria-hidden="true" viewBox="0 0 400 400" className="pointer-events-none absolute -end-24 -top-20 h-[420px] w-[420px] opacity-20">
        <circle cx="200" cy="200" r="150" fill="none" stroke="#c6a45c" strokeWidth="1.5" />
        <ellipse cx="200" cy="200" rx="70" ry="150" fill="none" stroke="#c6a45c" />
        <ellipse cx="200" cy="200" rx="150" ry="40" fill="none" stroke="#c6a45c" />
        <path d="M60 280 Q200 40 360 130" fill="none" stroke="#e3cd98" strokeWidth="2" strokeDasharray="6 10" />
      </svg>
      <div className="relative mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-20">
        {eyebrow && <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/5 px-3 py-1 text-xs text-gold-light"><span className="h-1.5 w-1.5 rounded-full bg-gold" />{eyebrow}</p>}
        <div className="mt-4 flex items-center gap-4 md:gap-6">{media}<Heading as="h1" className="max-w-4xl !text-3xl !font-bold md:!text-5xl">{title}</Heading></div>
        <GoldRule className="mt-5 !h-0.5 !w-12" />
        {lead && <p className="mt-5 max-w-2xl text-base leading-8 text-white/80 md:text-lg">{lead}</p>}
        {children && <div className="mt-7">{children}</div>}
      </div>
    </section>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-7xl px-5 md:px-8 ${className}`}>{children}</div>;
}
