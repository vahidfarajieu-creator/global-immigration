import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { registerAction } from "../account/actions";
import { siteSettings } from "@/lib/server/site-config";
import { accountErrors, emailAvailable } from "../account/errors";
import { AuthShell } from "../account/shell";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "account" });
  return { title: t("register.title"), robots: { index: false } };
}

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AuthShell
      title={t("register.title")}
      intro={t("register.intro")}
      footer={<p>{t("register.haveAccount")} <a className="text-gold-deep underline" href={`/${locale}/login`}>{t("login.signIn")}</a></p>}
    >
      {!(await siteSettings())["public.registration_enabled"] ? (
        <Notice tone="warning" title={t("registerOff.title")}>{t("registerOff.body")}</Notice>
      ) : !emailAvailable() ? (
        <Notice tone="warning" title={t("emailOff.title")}>{t("emailOff.body")}</Notice>
      ) : (
        <ActionForm replace action={registerAction} submit={t("register.submit")} pendingLabel={t("pending")} errors={await accountErrors()} doneText={t("register.done")}>
          <input type="hidden" name="locale" value={locale} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("givenName")} name="givenName" autoComplete="given-name" required maxLength={120} />
            <Field label={t("familyName")} name="familyName" autoComplete="family-name" required maxLength={120} />
          </div>
          <Field label={t("email")} name="email" type="email" autoComplete="email" required dir="ltr" />
          <Field label={t("password")} name="password" type="password" autoComplete="new-password" required minLength={12} dir="ltr" hint={t("passwordHint")} />
          <label className="flex items-start gap-3 text-sm leading-6">
            <input type="checkbox" name="privacy" required className="mt-1.5" />
            <span>{t.rich("register.privacy", { link: (c) => <a className="text-gold-deep underline" href={`/${locale}/legal/privacy`} target="_blank">{c}</a> })}</span>
          </label>
        </ActionForm>
      )}
    </AuthShell>
  );
}
