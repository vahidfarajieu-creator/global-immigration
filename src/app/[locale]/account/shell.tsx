import type { ReactNode } from "react";
import { Card, Heading } from "@/components/ui/card";

/** Narrow centred layout for sign-in and account forms. */
export function AuthShell({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <Heading as="h1" className="!text-3xl">{title}</Heading>
      {intro && <p className="mt-3 text-sm leading-7 text-muted">{intro}</p>}
      <Card className="mt-8">{children}</Card>
      {footer && <div className="mt-6 space-y-2 text-sm">{footer}</div>}
    </section>
  );
}
