import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Heading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { requirePermission } from "@/lib/server/session";
import { ARTICLE_TYPES, SYSTEM_PAGES } from "@/modules/content/service";
import { createArticleAction } from "../actions";

export default async function NewArticle({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission(locale, "content:draft");
  const t = await getTranslations("admin");
  return (
    <>
      <Heading as="h1" className="!text-3xl">{t("newArticle")}</Heading>
      <Card className="mt-8 max-w-xl">
        <form action={createArticleAction} className="space-y-5">
          <input type="hidden" name="uiLocale" value={locale} />
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("type")}
            <select name="type" className="h-11 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base">
              {ARTICLE_TYPES.map((ty) => <option key={ty} value={ty}>{t(`types.${ty}`)}</option>)}
            </select>
          </label>
          <Field label={t("slug")} name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" dir="ltr" hint={t("slugHint")} />
          <div className="text-xs text-muted">
            <p>{t("systemSlugs")}</p>
            <p dir="ltr" className="mt-1">page: {SYSTEM_PAGES.page.join(", ")}</p>
            <p dir="ltr">legal_policy: {SYSTEM_PAGES.legal_policy.join(", ")}</p>
          </div>
          <Button type="submit">{t("create")}</Button>
        </form>
      </Card>
    </>
  );
}
