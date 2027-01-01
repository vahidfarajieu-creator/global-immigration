import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthShell } from "../account/shell";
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
    <AuthShell
      title={t("title")}
      footer={<p>{ta("login.noAccount")} <a className="font-semibold text-gold-deep underline underline-offset-4" href={`/${locale}/register`}>{ta("register.title")}</a></p>}
    >
      {(sp.verified || sp.reset) && (
        <p role="status" className="mb-6 rounded-[var(--radius-sm)] bg-success/10 p-3 text-sm text-success">{sp.verified ? ta("login.verified") : ta("login.resetDone")}</p>
      )}
      <LoginForm locale={locale} />
      <p className="mt-5 text-center text-sm"><a className="text-gold-deep underline underline-offset-4" href={`/${locale}/forgot-password`}>{ta("login.forgot")}</a></p>
    </AuthShell>
  );
}
