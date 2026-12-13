import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, Eyebrow, GoldRule, Heading } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { brand } from "@/config/brand";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

/** Internal reference page for the component library. Not linked from public navigation. */
export default async function DesignSystemPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sample = new Date("2026-12-13T09:00:00Z");
  return (
    <div className="mx-auto max-w-5xl space-y-16 px-5 py-16 md:px-8">
      <section>
        <Eyebrow>Tokens</Eyebrow>
        <Heading as="h1" className="mt-3 !text-4xl">Design system</Heading>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Object.entries(brand.colors).map(([k, v]) => (
            <div key={k} className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-paper">
              <div className="h-20" style={{ background: v }} />
              <p className="px-3 py-2 text-sm"><strong>{k}</strong> <span className="text-muted" dir="ltr">{v}</span></p>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-4">
        <Eyebrow>Typography</Eyebrow>
        <Heading as="h1">Display heading / عنوان نمایشی</Heading>
        <Heading as="h2">Section heading / عنوان بخش</Heading>
        <Heading as="h3">Card heading / عنوان کارت</Heading>
        <p className="max-w-2xl">Body text in Inter. متن بدنه با فونت وزیرمتن برای فارسی و عربی، با فاصلهٔ خطوط بیشتر برای خوانایی.</p>
        <GoldRule />
      </section>
      <section className="space-y-4">
        <Eyebrow>Buttons</Eyebrow>
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-3 bg-ink p-6"><Button variant="onDark">On dark</Button></div>
      </section>
      <section className="space-y-4">
        <Eyebrow>Verification states</Eyebrow>
        <div className="flex flex-wrap gap-3">
          <VerificationBadge state="verified" label="Verified" />
          <VerificationBadge state="in_review" label="In review" />
          <VerificationBadge state="unverified" label="Not yet verified" />
          <VerificationBadge state="outdated" label="Needs re-verification" />
        </div>
      </section>
      <section className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <Field label="Email" type="email" hint="We never share your email." />
          <Field label="Passport number" error="This field is required." />
        </Card>
        <Card className="space-y-2 text-sm">
          <p><strong>Date:</strong> {formatDate(sample, locale)}</p>
          <p><strong>Number:</strong> {formatNumber(1234567.89, locale)}</p>
          <p><strong>Money (IRR):</strong> {formatMoney("150000000", "IRR", locale)}</p>
          <p><strong>Money (Toman):</strong> {formatMoney("150000000", "IRR", locale, { toman: true })}</p>
          <p><strong>Money (EUR):</strong> {formatMoney("1250.5", "EUR", locale)}</p>
        </Card>
      </section>
      <Notice title="Notice">Used for disclaimers and for features pending an external integration.</Notice>
    </div>
  );
}
