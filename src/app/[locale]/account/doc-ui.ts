import { getTranslations } from "next-intl/server";
import { accountErrors } from "./errors";

export const DOCUMENT_ERRORS = ["empty", "too_large", "unsupported_type", "infected", "scan_unavailable", "storage_unavailable", "not_available", "locked", "request_closed", "reason_required", "forbidden"] as const;

/** Translated labels and error texts shared by the client's upload forms. */
export async function uploadUi() {
  const t = await getTranslations("documents");
  const errors = { ...(await accountErrors()), ...Object.fromEntries(DOCUMENT_ERRORS.map((k) => [k, t(`errors.${k}`)])) };
  const labels = {
    title: t("upload.title"), type: t("upload.type"), file: t("upload.file"), fileHint: t("upload.fileHint"),
    submit: t("upload.submit"), pending: t("upload.pending"), done: t("upload.done"), choose: t("upload.choose"),
  };
  return { t, errors, labels, typeLabel: (k: string) => t(`types.${k}`) };
}

export function formatSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
