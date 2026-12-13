import { getTranslations, setRequestLocale } from "next-intl/server";
import { Heading } from "@/components/ui/card";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { listCountriesForAdmin } from "@/modules/intelligence/service";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";

export default async function AdminCountries({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission(locale, "route:read");
  const t = await getTranslations("intel");
  const tv = await getTranslations("verification");
  const names = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const rows = await asCurrentUser(listCountriesForAdmin);
  return (
    <>
      <Heading as="h1" className="!text-3xl">{t("countries")}</Heading>
      <div className="mt-8 overflow-x-auto rounded-[var(--radius-md)] border border-line bg-paper">
        <table className="w-full text-sm">
          <thead className="bg-warm text-muted">
            <tr>
              {["country", "status", "lastReviewed", "reviewer", "advice"].map((h) => <th key={h} className="px-4 py-3 text-start font-medium">{t(h)}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ c, reviewerEmail }) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><a className="underline underline-offset-4" href={`/${locale}/admin/countries/${c.isoCode.toLowerCase()}`}>{names.of(c.isoCode)}</a></td>
                <td className="px-4 py-3"><VerificationBadge state={c.verificationStatus} label={tv(c.verificationStatus)} /></td>
                <td className="px-4 py-3 text-muted">{c.lastReviewedAt ? formatDate(c.lastReviewedAt, locale, { dateStyle: "medium" }) : "—"}</td>
                <td className="px-4 py-3 text-muted" dir="ltr">{reviewerEmail ?? "—"}</td>
                <td className="px-4 py-3">{c.adviceEnabled ? t("on") : t("off")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
