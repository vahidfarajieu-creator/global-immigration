import type { ReactNode } from "react";
import { Eyebrow, GoldRule, Heading } from "@/components/ui/card";

export function PageHero({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string | null }) {
  return (
    <section className="bg-ink text-paper">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        {eyebrow && <Eyebrow className="text-gold">{eyebrow}</Eyebrow>}
        <Heading as="h1" className="mt-4 max-w-4xl !text-4xl md:!text-5xl">{title}</Heading>
        <GoldRule className="mt-6" />
        {lead && <p className="mt-6 max-w-2xl text-lg text-white/75">{lead}</p>}
      </div>
    </section>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-7xl px-5 md:px-8 ${className}`}>{children}</div>;
}
