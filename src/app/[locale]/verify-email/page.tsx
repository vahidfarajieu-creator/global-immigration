import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { verifyEmailAction } from "../account/actions";
import { accountErrors } from "../account/errors";
import { AuthShell } from "../account/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

/** The token is only used when the person presses the button, so link scanners in mail systems cannot consume it. */
export default async function VerifyEmailPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  const { token = "" } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <AuthShell title={t("verify.title")} intro={t("verify.intro")}>
      <ActionForm action={verifyEmailAction} submit={t("verify.submit")} pendingLabel={t("pending")} errors={await accountErrors()}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="token" value={token.slice(0, 200)} />
      </ActionForm>
    </AuthShell>
  );
}
