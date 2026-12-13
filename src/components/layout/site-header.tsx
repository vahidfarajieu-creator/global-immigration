import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { LOCALES, LOCALE_CODES, type Locale } from "@/i18n/locales";

export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations("nav");
  const name = locale === "fa" ? brand.nameFa : brand.name;
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink text-paper">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 md:px-8">
        <a href={`/${locale}`} className="font-[family-name:var(--font-display)] text-lg tracking-[0.18em] text-paper">
          {name}
        </a>
        {/* Native <details> gives an accessible, JS-free mobile menu and language switcher. */}
        <details className="group relative">
          <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] border border-white/20 px-3 text-sm text-gold-light hover:border-gold [&::-webkit-details-marker]:hidden">
            <span aria-hidden>🌐</span> {t("language")}: {LOCALES[locale].label}
          </summary>
          <ul className="absolute end-0 mt-2 w-48 overflow-hidden rounded-[var(--radius-md)] border border-white/10 bg-charcoal py-1 shadow-xl">
            {LOCALE_CODES.map((l) => (
              <li key={l}>
                <a
                  href={`/${l}`}
                  hrefLang={l}
                  lang={l}
                  aria-current={l === locale ? "true" : undefined}
                  className="block px-4 py-2 text-sm hover:bg-white/5 aria-[current=true]:text-gold"
                >
                  {LOCALES[l].label}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </header>
  );
}
