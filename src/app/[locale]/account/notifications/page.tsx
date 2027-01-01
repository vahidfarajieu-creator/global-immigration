import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { myNotifications } from "@/modules/employer/service";
import { markReadAction } from "../employer-actions";
import { employerErrors } from "../employer/errors";

export default async function NotificationsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("employer");
  const tm = await getTranslations("msgs");
  const items = await asCurrentUser((tx) => myNotifications(tx, p.userId));
  const text = (key: string, payload: Record<string, unknown>) => {
    if (key === "permit_expiry") return t("notify.permit", { org: String(payload.orgName ?? ""), type: t(`permitTypes.${String(payload.permitType ?? "other")}`), country: String(payload.countryCode ?? ""), date: payload.expiresOn ? formatDate(String(payload.expiresOn), locale) : "", days: Number(payload.daysLeft ?? 0) });
    if (key === "message") return tm("notify", { subject: String(payload.subject ?? "") });
    if (key === "licence_expiry") return t("notify.licence", { number: String(payload.number ?? ""), country: String(payload.countryCode ?? ""), date: payload.validTo ? formatDate(String(payload.validTo), locale) : "" });
    if (key === "appointment_reminder") return t("notify.appointment", { time: payload.startsAt ? formatDate(String(payload.startsAt), locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" }) : "" });
    return t("notify.generic");
  };
  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("notify.title")}</h1>
      {items.length === 0 ? <p className="text-sm text-muted">{t("notify.none")}</p> : (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {items.map((n) => (
              <li key={n.id} className={`flex flex-wrap justify-between gap-3 py-3 text-sm ${n.readAt ? "text-muted" : "font-medium"}`}>
                <span>{n.linkPath ? <a className="underline-offset-4 hover:underline" href={`/${locale}${n.linkPath}`}>{text(n.templateKey, (n.payload ?? {}) as Record<string, unknown>)}</a> : text(n.templateKey, (n.payload ?? {}) as Record<string, unknown>)}</span>
                <span className="text-muted">{formatDate(n.createdAt, locale)}</span>
              </li>
            ))}
          </ul>
          <ActionForm action={markReadAction} submit={t("notify.markRead")} errors={await employerErrors()} variant="secondary"><input type="hidden" name="locale" value={locale} /></ActionForm>
        </>
      )}
    </div>
  );
}
