import { getTranslations } from "next-intl/server";

/** Shows the result of the last admin action (?ok=1 or ?error=code). */
export async function Flash({ ok, error }: { ok?: string; error?: string }) {
  const t = await getTranslations("intel.errors");
  if (error) {
    const known = ["not_found", "invalid_state", "self_verification", "no_verified_source", "unverified_sources", "fee_without_source", "country_not_verified", "duplicate", "forbidden", "invalid_input"];
    return <p role="alert" className="mb-6 rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{t(known.includes(error) ? error : "invalid_input")}</p>;
  }
  if (ok) return <p role="status" className="mb-6 rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-3 text-sm text-success">{t("saved")}</p>;
  return null;
}
