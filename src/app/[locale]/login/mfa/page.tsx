import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Field } from "@/components/ui/field";
import { sessionPrincipal } from "@/lib/server/session";
import { mfaLoginAction } from "../../account/actions";
import { accountErrors } from "../../account/errors";
import { AuthShell } from "../../account/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

export default async function MfaLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await sessionPrincipal();
  if (!p) redirect(`/${locale}/login`);
  if (!p.mfaEnabled || p.mfaPassed) redirect(`/${locale}/account`);
  const t = await getTranslations("account");
  return (
    <AuthShell title={t("mfa.loginTitle")} intro={t("mfa.loginIntro")}>
      <ActionForm action={mfaLoginAction} submit={t("mfa.verify")} pendingLabel={t("pending")} errors={await accountErrors()}>
        <input type="hidden" name="locale" value={locale} />
        <Field label={t("mfa.code")} name="code" autoComplete="one-time-code" inputMode="text" required dir="ltr" maxLength={11} hint={t("mfa.codeHint")} autoFocus />
      </ActionForm>
    </AuthShell>
  );
}
