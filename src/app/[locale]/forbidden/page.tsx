import { getTranslations, setRequestLocale } from "next-intl/server";
import { Heading } from "@/components/ui/card";

export default async function Forbidden({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  return (
    <section className="mx-auto max-w-xl px-5 py-24 text-center">
      <Heading as="h1" className="!text-3xl">{t("forbiddenTitle")}</Heading>
      <p className="mt-4 text-muted">{t("forbiddenBody")}</p>
    </section>
  );
}
