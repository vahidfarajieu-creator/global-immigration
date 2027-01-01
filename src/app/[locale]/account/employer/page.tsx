import { getTranslations, setRequestLocale } from "next-intl/server";
import { Notice } from "@/components/ui/notice";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { myEmployerOrgs } from "@/modules/employer/service";

export default async function EmployerHome({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("employer");
  const orgs = await asCurrentUser((tx) => myEmployerOrgs(tx, p.userId));
  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("title")}</h1>
      <p className="text-sm leading-7 text-muted">{t("intro")}</p>
      {orgs.length === 0 ? (
        <Notice title={t("noneTitle")}>{t("noneBody")} <a className="underline" href={`/${locale}/account/organisation`}>{t("registerLink")}</a></Notice>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {orgs.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <a className="font-semibold underline-offset-4 hover:underline" href={`/${locale}/account/employer/${o.id}`}>{o.legalName}</a>
              <span className="text-muted">{t(`roles.${o.role}`)} · {t(`orgStatus.${o.status}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
