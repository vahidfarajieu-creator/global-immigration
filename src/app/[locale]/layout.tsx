import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { LOCALE_CODES, dirOf, type Locale } from "@/i18n/locales";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageView } from "@/components/layout/page-view";
import { siteSettings } from "@/lib/server/site-config";
import "@/styles/globals.css";

// Contact details, notices and approved texts can change at any time, so pages are rendered per request.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: t("title"), template: `%s | ${t("title")}` },
    description: t("description"),
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(LOCALE_CODES.map((l) => [l, `/${l}`])),
    },
  };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("nav");
  const s = await siteSettings();
  const notice = s[locale === "en" ? "public.notice_en" : "public.notice_fa"];
  return (
    <html lang={locale} dir={dirOf(locale as Locale)}>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-4 focus:py-2">
          {t("skip")}
        </a>
        <NextIntlClientProvider>
          <SiteHeader locale={locale as Locale} />
          {notice && <p role="status" className="border-b border-gold/40 bg-gold/15 px-5 py-2.5 text-center text-sm font-medium text-ink print:hidden">{notice}</p>}
          <main id="main">{children}</main>
          <SiteFooter />
          <PageView />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
