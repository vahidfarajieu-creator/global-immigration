import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { listMyCases } from "@/modules/cases/service";

export default async function MyCasesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("cases");
  const rows = await asCurrentUser((tx) => listMyCases(tx, p.userId));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("myTitle")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("myIntro")}</p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-[var(--radius-md)] border border-line bg-paper p-5 text-sm leading-7 text-muted">{t("myEmpty")}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((c) => (
            <li key={c.id}>
              <a href={`/${locale}/account/cases/${c.reference}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-paper p-5 hover:border-gold">
                <span>
                  <span className="block font-semibold"><bdi dir="ltr">{c.reference}</bdi> · {region.of(c.countryIso) ?? c.countryIso}</span>
                  <span className="text-sm text-muted">{t("openedOn", { date: formatDate(c.openedAt, locale) })}</span>
                </span>
                <span className="flex items-center gap-3 text-sm">
                  {c.openRequests > 0 && <span className="rounded-full bg-gold/15 px-3 py-1 text-gold-deep">{t("requestsWaiting", { count: c.openRequests })}</span>}
                  <span className="rounded-full border border-line px-3 py-1">{t(`status.${c.status}`)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
