import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { LOCALES, LOCALE_CODES, type Locale } from "@/i18n/locales";
import { Icon } from "@/components/ui/icon";
import { MAIN_NAV } from "./nav";
import { BrandMark } from "@/components/content/globe-art";

/** JS-free responsive header: inline nav on large screens, native <details> menu on mobile. */
export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations("nav");
  const name = locale === "fa" ? brand.nameFa : brand.name;
  const links = MAIN_NAV.map((n) => ({ ...n, label: t(n.key), href: `/${locale}${n.href}` }));
  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-paper backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:gap-6 md:px-8">
        <a href={`/${locale}`} className="flex min-w-0 items-center gap-2.5 text-paper xl:shrink-0">
          <BrandMark className="h-9 w-9 shrink-0" />
          <span className="truncate font-[family-name:var(--font-display)] text-base font-bold ltr:tracking-[0.1em] sm:text-lg">{name}</span>
        </a>
        <nav aria-label={t("main")} className="hidden xl:block">
          <ul className="flex gap-5 whitespace-nowrap text-sm text-white/80">
            {links.filter((l) => l.primary).map((l) => <li key={l.key}><a href={l.href} className="border-b-2 border-transparent py-2 transition-colors hover:border-gold hover:text-gold-light">{l.label}</a></li>)}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <a href={`/${locale}/account`} className="hidden h-10 items-center gap-2 rounded-full bg-gold px-4 text-sm font-semibold text-ink hover:bg-gold-light sm:flex"><Icon name="user" className="h-4 w-4" />{t("account")}</a>
          <details className="group relative">
            <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-white/20 px-3.5 text-sm text-gold-light hover:border-gold [&::-webkit-details-marker]:hidden">
              <span className="sr-only">{t("language")}: </span><span aria-hidden="true" className="sm:hidden">{locale.toUpperCase()}</span><span className="hidden sm:inline">{LOCALES[locale].label}</span>
            </summary>
            <ul className="absolute end-0 mt-2 w-44 overflow-hidden rounded-[var(--radius-md)] border border-white/10 bg-charcoal py-1 shadow-xl">
              {LOCALE_CODES.map((l) => (
                <li key={l}>
                  <a href={`/${l}`} hrefLang={l} lang={l} aria-current={l === locale ? "true" : undefined}
                     className="block px-4 py-2 text-sm hover:bg-white/5 aria-[current=true]:text-gold">{LOCALES[l].label}</a>
                </li>
              ))}
            </ul>
          </details>
          <details className="group relative xl:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-white/20 hover:border-gold [&::-webkit-details-marker]:hidden">
              <Icon name="menu" className="h-5 w-5" /><span className="sr-only">{t("menu")}</span>
            </summary>
            <nav aria-label={t("main")} className="absolute end-0 mt-3 w-[min(20rem,calc(100vw-2.5rem))] overflow-hidden rounded-[var(--radius-md)] border border-line bg-paper text-ink shadow-2xl">
              <ul className="max-h-[75dvh] overflow-y-auto p-2">
                {links.map((l) => (
                  <li key={l.key}>
                    <a href={l.href} className="flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 font-medium hover:bg-sky">
                      <Icon name={l.icon} className="h-9 w-9 shrink-0 rounded-full bg-sky p-2 text-ink" />{l.label}
                    </a>
                  </li>
                ))}
                <li className="mt-2 border-t border-line p-2 pt-3 sm:hidden"><a href={`/${locale}/account`} className="flex h-11 items-center justify-center gap-2 rounded-full bg-gold font-semibold text-ink"><Icon name="user" className="h-4 w-4" />{t("account")}</a></li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
