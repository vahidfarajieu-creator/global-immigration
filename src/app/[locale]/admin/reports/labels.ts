import { getTranslations } from "next-intl/server";
import { LOCALES, type Locale } from "@/i18n/locales";
import type { ReportKey, Row } from "@/modules/platform/reports";

/** Turns the codes in a report into words of the page's language. */
export async function reportLabels(locale: Locale) {
  const g = (namespace: string) => getTranslations({ locale, namespace });
  const [roles, cases, billing, contact, documents, assistants, ops] = await Promise.all(["roles", "cases", "billing", "contact", "documents", "assistants", "ops"].map(g));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const say = (t: typeof roles, key: string, raw: string) => (t!.has(key) ? t!(key) : raw);
  return (key: ReportKey, r: Row) => {
    const [code = "", ...rest] = r.label.split(" · ");
    const tail = rest.length ? ` · ${rest.join(" · ")}` : "";
    switch (key) {
      case "accounts": return say(roles, code, r.label);
      case "cases": return say(cases, `status.${code}`, r.label);
      case "case_countries": case "checks": return /^[A-Z]{2}$/.test(code) ? region.of(code) ?? code : code;
      case "appointments": return say(billing, `appointmentStatus.${code}`, r.label);
      case "enquiries": return say(contact, `topics.${code}`, r.label);
      case "documents": return say(documents, `status.${code}`, r.label);
      case "ai": return say(assistants, `name.${code}`, r.label);
      case "invoices": return say(billing, `status.${code}`, code) + tail;
      case "refunds": return say(ops, `refunds.state.${code}`, code) + tail;
      case "commissions": return say(ops, `commissions.state.${code}`, code) + tail;
      case "tax": return say(ops, "reports.name.tax", code) + tail;
      default: return r.label;
    }
  };
}
