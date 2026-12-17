import QRCode from "qrcode";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { Section } from "@/components/admin/inputs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { db } from "@/db/client";
import type { Locale } from "@/i18n/locales";
import { requireUser } from "@/lib/server/session";
import { getAccount, pendingMfaSecret } from "@/modules/identity/accounts";
import { confirmMfaAction, disableMfaAction, recoveryCodesAction, startMfaAction } from "../actions";
import { accountErrors } from "../errors";

export default async function SecurityPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ required?: string }> }) {
  const { locale } = await params;
  const { required } = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("account");
  const [a, pending, errors] = await Promise.all([getAccount(db, p.userId), pendingMfaSecret(db, p.userId), accountErrors()]);
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME ?? "GLOBAL IMMIGRATION";
  // The QR code is drawn on the server from our own data, so no third-party QR service ever sees the secret.
  const qrSvg = pending
    ? await QRCode.toString(`otpauth://totp/${encodeURIComponent(`${brand}:${pending.email}`)}?secret=${pending.secret}&issuer=${encodeURIComponent(brand)}&algorithm=SHA1&digits=6&period=30`, { type: "svg", margin: 1, width: 200 })
    : null;

  return (
    <div className="space-y-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("nav.security")}</h1>
      {required && !a.mfaEnabled && <Notice tone="warning" title={t("mfa.requiredTitle")}>{t("mfa.requiredBody")}</Notice>}
      <Section title={t("mfa.title")} aside={<span className={a.mfaEnabled ? "text-sm text-success" : "text-sm text-muted"}>{a.mfaEnabled ? t("mfa.on") : t("mfa.off")}</span>}>
        <p className="mb-5 text-sm leading-7 text-muted">{t("mfa.intro")}</p>
        {a.mfaEnabled ? (
          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="mb-3 font-semibold">{t("mfa.recoveryTitle")}</h3>
              <p className="mb-4 text-sm text-muted">{t("mfa.recoveryLeft", { n: a.recoveryCodesLeft })}</p>
              <ActionForm action={recoveryCodesAction} submit={t("mfa.newCodes")} pendingLabel={t("pending")} errors={errors} dataTitle={t("mfa.codesTitle")} variant="secondary">
                <Field label={t("changePw.current")} name="password" type="password" autoComplete="current-password" required dir="ltr" />
              </ActionForm>
            </div>
            <div>
              <h3 className="mb-3 font-semibold">{t("mfa.disableTitle")}</h3>
              <p className="mb-4 text-sm text-muted">{t("mfa.disableHint")}</p>
              <ActionForm action={disableMfaAction} submit={t("mfa.disable")} pendingLabel={t("pending")} errors={errors} variant="secondary">
                <input type="hidden" name="locale" value={locale} />
                <Field label={t("changePw.current")} name="password" type="password" autoComplete="current-password" required dir="ltr" />
              </ActionForm>
            </div>
          </div>
        ) : pending && qrSvg ? (
          <div className="grid gap-8 md:grid-cols-[220px_1fr]">
            <div>
              <div className="w-[200px] bg-white p-2" aria-label={t("mfa.qrLabel")} role="img" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <p className="mt-3 text-xs text-muted">{t("mfa.manual")}</p>
              <code dir="ltr" className="mt-1 block break-all text-sm" data-testid="mfa-secret">{pending.secret.match(/.{1,4}/g)?.join(" ")}</code>
            </div>
            <ActionForm action={confirmMfaAction} submit={t("mfa.confirm")} pendingLabel={t("pending")} errors={errors} dataTitle={t("mfa.codesTitle")}>
              <ol className="list-decimal space-y-1 ps-5 text-sm leading-7">
                <li>{t("mfa.step1")}</li>
                <li>{t("mfa.step2")}</li>
                <li>{t("mfa.step3")}</li>
              </ol>
              <Field label={t("mfa.code")} name="code" autoComplete="one-time-code" inputMode="numeric" required dir="ltr" maxLength={6} />
            </ActionForm>
          </div>
        ) : (
          <form action={startMfaAction}>
            <input type="hidden" name="locale" value={locale} />
            <Button>{t("mfa.start")}</Button>
          </form>
        )}
      </Section>
    </div>
  );
}
