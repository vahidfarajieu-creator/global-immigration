import { LOCALES, type Locale } from "./locales";

/** Dates: Persian locale renders the Solar Hijri (Jalali) calendar with Persian digits. */
export function formatDate(value: Date | string, locale: Locale, opts: Intl.DateTimeFormatOptions = { dateStyle: "long" }) {
  const l = LOCALES[locale];
  return new Intl.DateTimeFormat(`${l.intl}-u-ca-${l.calendar}`, { timeZone: "Asia/Tehran", ...opts }).format(new Date(value));
}

export function formatNumber(value: number, locale: Locale, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(LOCALES[locale].intl, opts).format(value);
}

/**
 * Money is stored in major units as a decimal string. IRR has no minor units.
 * `toman` displays IRR divided by 10, the unit Iranians use day to day; storage always stays in IRR.
 */
export function formatMoney(amount: string | number, currency: string, locale: Locale, opts: { toman?: boolean } = {}) {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (currency === "IRR" && opts.toman) {
    const t = formatNumber(Math.round(n / 10), locale);
    return locale === "fa" ? `${t} تومان` : `${t} Toman`;
  }
  return new Intl.NumberFormat(LOCALES[locale].intl, { style: "currency", currency, maximumFractionDigits: currency === "IRR" ? 0 : 2 }).format(n);
}
