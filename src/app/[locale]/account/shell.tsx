import type { ReactNode } from "react";
import { BrandMark } from "@/components/content/globe-art";
import { Card, Heading } from "@/components/ui/card";

/** Narrow centred layout for sign-in and account forms. */
export function AuthShell({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <>
      <div className="hero-bg pb-28 pt-12 text-center text-paper">
        <div className="mx-auto max-w-md px-5">
          <BrandMark className="mx-auto h-14 w-14" />
          <Heading as="h1" className="mt-5 !text-3xl !font-bold">{title}</Heading>
          {intro && <p className="mt-3 text-sm leading-7 text-white/80">{intro}</p>}
        </div>
      </div>
      <section className="relative mx-auto -mt-20 max-w-md px-5">
        <Card className="!rounded-[24px] shadow-xl shadow-ink/10">{children}</Card>
        {footer && <div className="mt-6 space-y-2 text-center text-sm">{footer}</div>}
      </section>
    </>
  );
}
