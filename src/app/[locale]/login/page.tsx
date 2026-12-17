import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ verified?: string; reset?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const ta = await getTranslations("account");
  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <Heading as="h1" className="!text-3xl">{t("title")}</Heading>
      {(sp.verified || sp.reset) && (
        <p role="status" className="mt-6 border-s-2 border-success bg-success/5 p-3 text-sm text-success">{sp.verified ? ta("login.verified") : ta("login.resetDone")}</p>
      )}
      <Card className="mt-8"><LoginForm locale={locale} /></Card>
      <div className="mt-6 space-y-2 text-sm">
        <p><a className="text-gold-deep underline" href={`/${locale}/forgot-password`}>{ta("login.forgot")}</a></p>
        <p>{ta("login.noAccount")} <a className="text-gold-deep underline" href={`/${locale}/register`}>{ta("register.title")}</a></p>
      </div>
    </section>
  );
}
