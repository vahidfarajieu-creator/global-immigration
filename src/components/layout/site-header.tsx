import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { LOCALES, LOCALE_CODES, type Locale } from "@/i18n/locales";
import { MAIN_NAV } from "./nav";

/** JS-free responsive header: inline nav on large screens, native <details> menu on mobile. */
export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations("nav");
  const name = locale === "fa" ? brand.nameFa : brand.name;
  const links = MAIN_NAV.map((n) => ({ ...n, label: t(n.key), href: `/${locale}${n.href}` }));
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink text-paper">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:gap-6 md:px-8">
        <a href={`/${locale}`} className="min-w-0 truncate xl:shrink-0 font-[family-name:var(--font-display)] text-base tracking-[0.1em] text-paper sm:text-lg sm:tracking-[0.18em]">{name}</a>
        <nav aria-label={t("main")} className="hidden xl:block">
          <ul className="flex gap-5 whitespace-nowrap text-sm text-white/80">
            {links.filter((l) => l.primary).map((l) => <li key={l.key}><a href={l.href} className="hover:text-gold-light">{l.label}</a></li>)}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <a href={`/${locale}/account`} className="hidden h-10 items-center rounded-[var(--radius-sm)] px-3 text-sm text-paper hover:text-gold-light sm:flex">{t("account")}</a>
          <details className="group relative">
            <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] border border-white/20 px-3 text-sm text-gold-light hover:border-gold [&::-webkit-details-marker]:hidden">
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
            <summary className="flex h-10 cursor-pointer list-none items-center rounded-[var(--radius-sm)] border border-white/20 px-3 text-sm hover:border-gold [&::-webkit-details-marker]:hidden">
              {t("menu")}
            </summary>
            <nav aria-label={t("main")} className="absolute end-0 mt-2 w-60 rounded-[var(--radius-md)] border border-white/10 bg-charcoal py-2 shadow-xl">
              <ul>
                {links.map((l) => <li key={l.key}><a href={l.href} className="block px-4 py-2.5 hover:bg-white/5">{l.label}</a></li>)}
                <li className="border-t border-white/10 sm:hidden"><a href={`/${locale}/account`} className="block px-4 py-2.5 hover:bg-white/5">{t("account")}</a></li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
