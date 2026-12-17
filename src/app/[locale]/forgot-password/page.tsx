import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { forgotPasswordAction } from "../account/actions";
import { accountErrors, emailAvailable } from "../account/errors";
import { AuthShell } from "../account/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

export default async function ForgotPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AuthShell title={t("forgot.title")} intro={t("forgot.intro")} footer={<a className="text-gold-deep underline" href={`/${locale}/login`}>{t("login.back")}</a>}>
      {!emailAvailable() ? (
        <Notice tone="warning" title={t("emailOff.title")}>{t("emailOff.body")}</Notice>
      ) : (
        <ActionForm replace action={forgotPasswordAction} submit={t("forgot.submit")} pendingLabel={t("pending")} errors={await accountErrors()} doneText={t("forgot.done")}>
          <input type="hidden" name="locale" value={locale} />
          <Field label={t("email")} name="email" type="email" autoComplete="email" required dir="ltr" />
        </ActionForm>
      )}
    </AuthShell>
  );
}
