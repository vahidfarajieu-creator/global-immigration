import { getLocale, getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { FOOTER_LEGAL, MAIN_NAV } from "./nav";

export async function SiteFooter() {
  const locale = await getLocale();
  const t = await getTranslations("footer");
  const tl = await getTranslations("legal");
  const tn = await getTranslations("nav");
  return (
    <footer className="mt-24 bg-ink text-sm text-white/70">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-3 md:px-8">
        <div>
          <p className="font-[family-name:var(--font-display)] tracking-[0.18em] text-paper">{locale === "fa" ? brand.nameFa : brand.name}</p>
          <p className="mt-3 max-w-xs">{t("tagline")}</p>
        </div>
        <nav aria-label={t("company")}>
          <ul className="space-y-2">
            {MAIN_NAV.filter((n) => !n.primary).map((n) => <li key={n.key}><a href={`/${locale}${n.href}`} className="hover:text-gold-light">{tn(n.key)}</a></li>)}
            <li><a href={`/${locale}/pricing`} className="hover:text-gold-light">{tn("pricing")}</a></li>
            <li><a href={`/${locale}/contact`} className="hover:text-gold-light">{tn("contact")}</a></li>
            <li><a href={`/${locale}/login`} className="hover:text-gold-light">{tn("login")}</a></li>
          </ul>
        </nav>
        <nav aria-label={tl("eyebrow")}>
          <ul className="space-y-2">
            {FOOTER_LEGAL.map((s) => <li key={s}><a href={`/${locale}/legal/${s}`} className="hover:text-gold-light">{tl(s)}</a></li>)}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 md:flex-row md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} {brand.name}. {t("rights")}</p>
          <p className="text-gold-light">{t("noAdvice")}</p>
        </div>
      </div>
    </footer>
  );
}
