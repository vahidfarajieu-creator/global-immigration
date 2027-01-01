import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { reviewQueue } from "@/modules/ai/service";
import { reviewAction } from "../ai-actions";

export default async function AiReviewPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await currentPrincipal();
  if (!p || !can(p.roles, "ai:review")) redirect(`/${locale}/forbidden`);
  const t = await getTranslations("assistant.review");
  const items = await asCurrentUser((tx) => reviewQueue(tx));
  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("title")}</h1>
      <p className="text-sm text-muted">{t("lead")}</p>
      {q.ok && <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-3 text-sm">{t("saved")}</p>}
      {q.error && <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t("error")}</p>}
      {items.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : (
        <ul className="space-y-6">
          {items.map((i) => (
            <li key={i.id} className="space-y-3 rounded-[var(--radius-md)] border border-line p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted"><span>{t(`reasons.${i.reason}`)}</span><span>{formatDate(i.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })}</span></div>
              <p><strong>{t("question")}:</strong> <span dir="auto">{i.question}</span></p>
              <pre className="whitespace-pre-wrap rounded bg-sky/60 p-3 font-sans" dir="auto">{i.answer}</pre>
              <form action={reviewAction} className="grid gap-2">
                <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={i.id} />
                <textarea name="corrected" rows={2} dir="auto" placeholder={t("correctedPlaceholder")} className="rounded-[var(--radius-sm)] border border-line bg-paper p-2" />
                <div className="flex flex-wrap gap-2">
                  <Button name="decision" value="approved" type="submit" variant="secondary">{t("approve")}</Button>
                  <Button name="decision" value="corrected" type="submit" variant="secondary">{t("correct")}</Button>
                  <Button name="decision" value="rejected" type="submit" variant="secondary">{t("reject")}</Button>
                  <Button name="decision" value="escalated" type="submit" variant="secondary">{t("escalate")}</Button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
