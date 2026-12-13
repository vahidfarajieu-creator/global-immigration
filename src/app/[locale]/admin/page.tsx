import { count, eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { articleVersions, contactEnquiries } from "@/db/schema";
import { Card, Heading } from "@/components/ui/card";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireStaff } from "@/lib/server/session";
import { can } from "@/lib/rbac/permissions";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";

/** All figures are live database counts, visible only to roles that may see them. */
export default async function AdminHome({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");
  const p = await requireStaff(locale);
  const stats = await asCurrentUser(async (tx) => {
    const [inReview] = await tx.select({ n: count() }).from(articleVersions).where(eq(articleVersions.status, "in_review"));
    const [published] = await tx.select({ n: count() }).from(articleVersions).where(eq(articleVersions.status, "published"));
    const newEnquiries = can(p.roles, "user:manage")
      ? (await tx.select({ n: count() }).from(contactEnquiries).where(eq(contactEnquiries.status, "new")))[0]!.n
      : null;
    return { inReview: inReview!.n, published: published!.n, newEnquiries };
  });
  const tiles = [
    { label: t("stats.inReview"), value: stats.inReview, href: `/${locale}/admin/content` },
    { label: t("stats.published"), value: stats.published, href: `/${locale}/admin/content` },
    ...(stats.newEnquiries === null ? [] : [{ label: t("stats.newEnquiries"), value: stats.newEnquiries, href: `/${locale}/admin/enquiries` }]),
  ];
  return (
    <>
      <Heading as="h1" className="!text-3xl">{t("dashboard")}</Heading>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {tiles.map((s) => (
          <a key={s.label} href={s.href}>
            <Card className="transition-colors hover:border-gold">
              <p className="text-sm text-muted">{s.label}</p>
              <p className="mt-2 font-[family-name:var(--font-display)] text-4xl">{formatNumber(s.value, locale)}</p>
            </Card>
          </a>
        ))}
      </div>
    </>
  );
}
