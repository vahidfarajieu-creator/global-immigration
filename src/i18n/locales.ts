/**
 * Adding a language = add it here + add messages/<code>.json. No layout changes needed:
 * direction, fonts, number system and calendar are derived from this table.
 */
export const LOCALES = {
  fa: { label: "فارسی", dir: "rtl", intl: "fa-IR", calendar: "persian", currency: "IRR" },
  en: { label: "English", dir: "ltr", intl: "en-GB", calendar: "gregory", currency: "USD" },
  ar: { label: "العربية", dir: "rtl", intl: "ar", calendar: "gregory", currency: "AED" },
  fr: { label: "Français", dir: "ltr", intl: "fr-FR", calendar: "gregory", currency: "EUR" },
  es: { label: "Español", dir: "ltr", intl: "es-ES", calendar: "gregory", currency: "EUR" },
  de: { label: "Deutsch", dir: "ltr", intl: "de-DE", calendar: "gregory", currency: "EUR" },
  pt: { label: "Português", dir: "ltr", intl: "pt-PT", calendar: "gregory", currency: "EUR" },
} as const;

export type Locale = keyof typeof LOCALES;
/** Languages switched on for visitors. The others stay in the table, ready, until their translations are done. */
export const LOCALE_CODES: Locale[] = ["fa", "en"];
export const DEFAULT_LOCALE: Locale = "fa";

export function isLocale(v: string): v is Locale {
  return (LOCALE_CODES as string[]).includes(v);
}
export function dirOf(locale: Locale) {
  return LOCALES[locale].dir;
}
