import { getTranslations, setRequestLocale } from "next-intl/server";
import { ResultFlash } from "@/components/admin/result-flash";
import { Section } from "@/components/admin/inputs";
import { UploadForm } from "@/components/documents/upload-form";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { fileDeps } from "@/lib/server/files/deps";
import { requireUser } from "@/lib/server/session";
import { ensureClient } from "@/modules/clients/service";
import { latestReviews, listMyDocuments } from "@/modules/documents/service";
import { deleteDocumentAction } from "../documents-actions";
import { formatSize, uploadUi } from "../doc-ui";

export default async function MyDocumentsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const ta = await getTranslations("account");
  const ui = await uploadUi();
  const { t } = ui;
  const { docs, reviews } = await asCurrentUser(async (tx) => {
    await ensureClient(tx, p.userId);
    const docs = await listMyDocuments(tx, p.userId);
    return { docs, reviews: await latestReviews(tx, docs.map((d) => d.id)) };
  });
  const deps = fileDeps();
  const ready = Boolean(deps.store) && (Boolean(deps.scan) || deps.allowUnscanned);
  const back = `/${locale}/account/documents`;
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={ui.errors} savedText={ta("saved")} />
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{t("intro")}</p>
      </div>
      <Section title={t("upload.heading")}>
        {ready ? (
          <>
            {!deps.scan && <p className="mb-4 rounded-[var(--radius-sm)] border border-gold/40 bg-[#fdf9ef] p-3 text-xs leading-6">{t("devNoScan")}</p>}
            <UploadForm labels={ui.labels} errors={ui.errors} typeLabel={ui.typeLabel} />
          </>
        ) : (
          <p className="rounded-[var(--radius-sm)] border border-gold/40 bg-[#fdf9ef] p-4 text-sm leading-7">{t("notConnected")}</p>
        )}
      </Section>
      <Section title={t("listTitle")}>
        {docs.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : (
          <ul className="divide-y divide-line text-sm">
            {docs.map((d) => {
              const review = reviews.get(d.id);
              const locked = d.status === "under_review" || d.status === "accepted";
              return (
                <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                  <div className="space-y-1">
                    <p className="font-medium">{d.title}</p>
                    <p className="text-muted">
                      {ui.typeLabel(d.documentType)} · {formatSize(d.sizeBytes)} · {formatDate(d.createdAt, locale)}
                      {d.caseReference && <> · <bdi dir="ltr">{d.caseReference}</bdi></>}
                      {(d.versionNumber ?? 1) > 1 && <> · {t("version", { n: d.versionNumber ?? 1 })}</>}
                    </p>
                    {d.status === "rejected" && review?.comments && <p className="text-danger">{t("rejectedBecause", { reason: review.comments })}</p>}
                    {d.scanStatus === "skipped" && <p className="text-xs text-muted">{t("notScanned")}</p>}
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="rounded-full border border-line px-3 py-1">{t(`status.${d.status}`)}</span>
                    <a className="text-gold-deep underline underline-offset-4" href={`/${locale}/files/${d.id}`}>{t("download")}</a>
                    {!locked && (
                      <form action={deleteDocumentAction}>
                        <input type="hidden" name="id" value={d.id} /><input type="hidden" name="back" value={back} />
                        <button className="text-danger underline underline-offset-4">{t("remove")}</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}
