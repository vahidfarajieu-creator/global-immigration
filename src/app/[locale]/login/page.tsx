import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { LoginForm } from "./login-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <Heading as="h1" className="!text-3xl">{t("title")}</Heading>
      <Card className="mt-8"><LoginForm locale={locale} /></Card>
      <Notice title={t("registerTitle")} className="mt-6">{t("registerPending")}</Notice>
    </section>
  );
}
