import { getTranslations, setRequestLocale } from "next-intl/server";
import { TextArea } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requirePermission } from "@/lib/server/session";
import { listRequests } from "@/modules/compliance/data-requests";
import { accountErrors } from "../../account/errors";
import { advanceRequestAction, closeRequestAction, eraseAction } from "../people-actions";

export default async function DataRequestsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; all?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requirePermission(locale, "data_request:handle");
  const t = await getTranslations("privacy");
  const tp = await getTranslations("people");
  const rows = await asCurrentUser((tx) => listRequests(tx, { userId: p.userId, roles: p.roles }, sp.all ? "all" : "open"));
  const back = `/${locale}/admin/data-requests`;
  const errors = { ...(await accountErrors()), forbidden: tp("forbidden"), legal_hold: t("errors.legal_hold"), open_cases: t("errors.open_cases"), self_handling: t("errors.self_handling"), reason_required: t("errors.reason_required") };
  const now = Date.now();
  const hidden = (id: string) => <><input type="hidden" name="back" value={back} /><input type="hidden" name="id" value={id} /></>;
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={errors} savedText={tp("saved")} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("queue")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("queueHint")}</p>
        </div>
        <a className="text-sm text-gold-deep underline" href={sp.all ? back : `${back}?all=1`}>{sp.all ? t("showOpen") : t("showAll")}</a>
      </div>
      {rows.length === 0 ? <p className="text-muted">{t("noRequests")}</p> : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const open = ["received", "identity_check", "in_progress"].includes(r.status);
            const overdue = open && r.dueAt.getTime() < now;
            return (
              <li key={r.id} className="rounded-[var(--radius-md)] border border-line bg-paper p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <p className="text-base font-semibold">{t(`requestTypes.${r.type}`)} · <bdi dir="ltr">{r.email}</bdi></p>
                    <p className="text-muted">{t(`status.${r.status}`)} · {formatDate(r.createdAt, locale)} · <span className={overdue ? "font-semibold text-danger" : ""}>{t("dueBy", { date: formatDate(r.dueAt, locale) })}</span></p>
                    {r.details && <p className="max-w-2xl whitespace-pre-wrap pt-1">{r.details}</p>}
                  </div>
                  {open && r.userId !== p.userId && (
                    <div className="flex flex-wrap gap-2">
                      {r.status === "received" && <form action={advanceRequestAction}>{hidden(r.id)}<input type="hidden" name="status" value="identity_check" /><Button size="sm" variant="secondary">{t("startIdentity")}</Button></form>}
                      {r.status !== "in_progress" && <form action={advanceRequestAction}>{hidden(r.id)}<input type="hidden" name="status" value="in_progress" /><Button size="sm" variant="secondary">{t("startWork")}</Button></form>}
                    </div>
                  )}
                </div>
                {open && r.userId !== p.userId && (
                  <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                    <form action={closeRequestAction} className="space-y-3">
                      {hidden(r.id)}
                      <TextArea label={t("outcomeNote")} name="note" rows={2} required maxLength={2000} />
                      <div className="flex gap-2">
                        {r.type !== "erasure" && <Button size="sm" name="outcome" value="completed">{t("complete")}</Button>}
                        <Button size="sm" variant="secondary" name="outcome" value="rejected">{t("reject")}</Button>
                      </div>
                    </form>
                    {r.type === "erasure" && (
                      <form action={eraseAction} className="space-y-3 border-s-2 border-danger ps-4">
                        {hidden(r.id)}
                        <p className="text-sm leading-6">{t("eraseWarning")}</p>
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" required /> {t("eraseConfirm")}</label>
                        <Button size="sm">{t("erase")}</Button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
