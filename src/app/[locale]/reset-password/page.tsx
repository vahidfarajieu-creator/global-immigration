import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Field } from "@/components/ui/field";
import { resetPasswordAction } from "../account/actions";
import { accountErrors } from "../account/errors";
import { AuthShell } from "../account/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  const { token = "" } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AuthShell title={t("reset.title")} intro={t("reset.intro")}>
      <ActionForm action={resetPasswordAction} submit={t("reset.submit")} pendingLabel={t("pending")} errors={await accountErrors()}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="token" value={token.slice(0, 200)} />
        <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" required minLength={12} dir="ltr" hint={t("passwordHint")} />
        <Field label={t("confirmPassword")} name="confirm" type="password" autoComplete="new-password" required dir="ltr" />
      </ActionForm>
    </AuthShell>
  );
}
