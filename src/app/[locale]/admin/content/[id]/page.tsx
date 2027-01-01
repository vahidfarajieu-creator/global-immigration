import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, Eyebrow, Heading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Markdown } from "@/components/content/markdown";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { can } from "@/lib/rbac/permissions";
import * as cms from "@/modules/content/service";
import { LOCALE_CODES, LOCALES, dirOf, isLocale, type Locale } from "@/i18n/locales";
import { formatDate } from "@/i18n/format";
import { saveDraftAction, transitionAction } from "../actions";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function EditArticle({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { locale, id } = await params;
  const { lang } = await searchParams;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const p = await requirePermission(locale, "content:draft", "content:publish");
  const t = await getTranslations("admin");
  const editLocale: Locale = lang && isLocale(lang) ? lang : "fa";
  let data;
  try {
    data = await asCurrentUser((tx) => cms.getArticleForEditor(tx, { userId: p.userId, roles: p.roles }, id));
  } catch (e) {
    if (e instanceof cms.ContentError) notFound();
    throw e;
  }
  const versions = data.versions.filter((v) => v.locale === editLocale);
  const latest = versions[0];
  const body = (latest?.body as { text?: string } | undefined)?.text ?? "";
  const seo = (latest?.seo as { title?: string; description?: string } | undefined) ?? {};
  const canDraft = can(p.roles, "content:draft");
  const canPublish = can(p.roles, "content:publish");
  const isLegal = data.article.type === "legal_policy";

  return (
    <>
      <Eyebrow>{t(`types.${data.article.type}`)}</Eyebrow>
      <Heading as="h1" className="mt-2 !text-3xl" dir="ltr">{data.article.slug}</Heading>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label={t("languages")}>
        {LOCALE_CODES.map((l) => (
          <a key={l} href={`?lang=${l}`} aria-current={l === editLocale ? "page" : undefined}
             className="rounded-full border border-line px-3 py-1 text-sm aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper">
            {LOCALES[l].label}
          </a>
        ))}
      </nav>
      {isLegal && <Notice tone="warning" title={t("legalTitle")} className="mt-6">{t("legalBody")}</Notice>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        {canDraft ? <Card>
          <form action={saveDraftAction} className="space-y-5" dir={dirOf(editLocale)} lang={editLocale}>
            <input type="hidden" name="articleId" value={id} />
            <input type="hidden" name="locale" value={editLocale} />
            <Field label={t("fields.title")} name="title" defaultValue={latest?.title ?? ""} required />
            <Field label={t("fields.summary")} name="summary" defaultValue={latest?.summary ?? ""} />
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("fields.body")}
              <textarea name="body" defaultValue={body} rows={18}
                className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-sm leading-7 focus:border-gold" />
              <span className="text-xs font-normal text-muted">{t("fields.bodyHint")}</span>
            </label>
            <Field label={t("fields.seoTitle")} name="seoTitle" defaultValue={seo.title ?? ""} maxLength={70} />
            <Field label={t("fields.seoDescription")} name="seoDescription" defaultValue={seo.description ?? ""} maxLength={170} />
            <Button type="submit">{latest && latest.status !== "draft" ? t("saveAsNewVersion") : t("saveDraft")}</Button>
          </form>
        </Card> : <Card dir={dirOf(editLocale)} lang={editLocale}>
          {latest ? <>
            <h2 className="text-xl font-bold">{latest.title}</h2>
            {latest.summary && <p className="mt-3 text-muted">{latest.summary}</p>}
            <div className="mt-6"><Markdown source={body} /></div>
          </> : <p className="text-muted">{t("noVersions")}</p>}
        </Card>}

        <aside className="space-y-4">
          <Card className="!p-5">
            <p className="text-sm font-semibold">{t("versions")}</p>
            {versions.length === 0 && <p className="mt-2 text-sm text-muted">{t("noVersions")}</p>}
            <ul className="mt-3 space-y-3">
              {versions.map((v) => (
                <li key={v.id} className="border-t border-line pt-3 text-sm">
                  <p>v{v.versionNumber} · <strong>{t(`status.${v.status}`)}</strong></p>
                  <p className="text-xs text-muted">{formatDate(v.updatedAt, locale, { dateStyle: "medium", timeStyle: "short" })}</p>
                  <form action={transitionAction} className="mt-2 flex gap-2">
                    <input type="hidden" name="versionId" value={v.id} />
                    {v.status === "draft" && canDraft && <Button name="op" value="submit" size="sm" variant="secondary">{t("submit")}</Button>}
                    {v.status === "in_review" && canPublish && (
                      <>
                        <Button name="op" value="publish" size="sm" disabled={isLegal && v.createdBy === p.userId}>{t("publish")}</Button>
                        <Button name="op" value="return" size="sm" variant="ghost">{t("return")}</Button>
                      </>
                    )}
                  </form>
                  {v.status === "in_review" && isLegal && v.createdBy === p.userId && <p className="mt-1 text-xs text-warning">{t("needsOtherReviewer")}</p>}
                </li>
              ))}
            </ul>
          </Card>
          {latest && canDraft && (
            <Card className="!p-5" dir={dirOf(editLocale)} lang={editLocale}>
              <p className="mb-3 text-sm font-semibold">{t("preview")}</p>
              <Markdown source={body} />
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}
