import { desc } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { contactEnquiries } from "@/db/schema";
import { Card, Heading } from "@/components/ui/card";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";

export default async function Enquiries({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission(locale, "user:manage");
  const t = await getTranslations("admin");
  const tc = await getTranslations("contact");
  const rows = await asCurrentUser((tx) => tx.select().from(contactEnquiries).orderBy(desc(contactEnquiries.createdAt)).limit(100));
  return (
    <>
      <Heading as="h1" className="!text-3xl">{t("enquiries")}</Heading>
      {rows.length === 0 && <p className="mt-8 text-muted">{t("noEnquiries")}</p>}
      <div className="mt-8 space-y-4">
        {rows.map((r) => (
          <Card key={r.id} className="!p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{r.name} <span className="text-sm font-normal text-muted" dir="ltr">· {r.email}{r.phone ? ` · ${r.phone}` : ""}</span></p>
              <p className="text-xs text-muted">{formatDate(r.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
            <p className="mt-1 text-sm text-gold-deep">{tc(`topics.${r.topic}`)}{r.destinationCountry ? ` · ${r.destinationCountry}` : ""} · {r.locale}</p>
            <p className="mt-3 whitespace-pre-line text-sm">{r.message}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
