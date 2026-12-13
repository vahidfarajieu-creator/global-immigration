import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { integrationStatus, serverEnv } from "@/lib/env/server";
import type { Locale } from "@/i18n/locales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

export default async function StatusPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("status");
  let status: ReturnType<typeof integrationStatus> | null = null;
  try {
    status = integrationStatus(serverEnv());
  } catch {
    status = null;
  }
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 md:px-8">
      <Heading as="h1" className="!text-4xl">{t("title")}</Heading>
      <p className="mt-4 text-muted">{t("lead")}</p>
      {status === null ? (
        <Notice tone="warning" title={t("title")} className="mt-8">{t("envError")}</Notice>
      ) : (
        <Card className="mt-8 !p-0">
          <ul className="divide-y divide-line">
            {(Object.keys(status) as Array<keyof typeof status>).map((k) => (
              <li key={k} className="flex items-center justify-between gap-4 px-6 py-4">
                <span>{t(k)}</span>
                <span className={status[k] ? "text-success" : "text-warning"}>{status[k] ? t("configured") : t("pending")}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
