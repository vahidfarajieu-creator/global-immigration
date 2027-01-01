import { getLocale, getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { BrandMark } from "@/components/content/globe-art";
import { Icon } from "@/components/ui/icon";
import { formatYear } from "@/i18n/format";
import { siteSettings } from "@/lib/server/site-config";
import type { Locale } from "@/i18n/locales";
import { FOOTER_LEGAL, MAIN_NAV } from "./nav";

export async function SiteFooter() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("footer");
  const tl = await getTranslations("legal");
  const tn = await getTranslations("nav");
  const s = await siteSettings();
  const l = locale === "en" ? "en" : "fa";
  const phone = s["public.contact_phone"], email = s["public.contact_email"];
  const details = [s[`public.address_${l}`], s[`public.hours_${l}`], s[`public.licence_${l}`]].filter(Boolean);
  const link = "inline-block py-1 hover:text-gold-light";
  const col = "mb-3 text-sm font-semibold text-gold-light";
  return (
    <footer className="hero-bg mt-20 text-sm text-white/75 print:hidden">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-14 md:grid-cols-4 md:px-8">
        <div className="col-span-2 md:col-span-1">
          <p className="flex items-center gap-3 text-base font-bold text-paper"><BrandMark className="h-10 w-10" />{locale === "fa" ? brand.nameFa : brand.name}</p>
          <p className="mt-4 max-w-xs leading-7">{t("tagline")}</p>
          {(details.length > 0 || phone || email) && (
            <ul className="mt-4 max-w-xs space-y-1.5 leading-7">
              {details.map((d) => <li key={d} dir="auto">{d}</li>)}
              {phone && <li><a dir="ltr" className={link} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></li>}
              {email && <li><a dir="ltr" className={link} href={`mailto:${email}`}>{email}</a></li>}
            </ul>
          )}
          <a href={`/${locale}/contact`} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full border border-gold/50 px-5 font-medium text-gold-light hover:bg-gold hover:text-ink"><Icon name="mail" className="h-4 w-4" />{tn("contact")}</a>
        </div>
        <nav aria-label={t("explore")}>
          <p className={col}>{t("explore")}</p>
          <ul>{MAIN_NAV.filter((n) => n.primary && n.key !== "contact").map((n) => <li key={n.key}><a href={`/${locale}${n.href}`} className={link}>{tn(n.key)}</a></li>)}</ul>
        </nav>
        <nav aria-label={t("company")}>
          <p className={col}>{t("company")}</p>
          <ul>
            {MAIN_NAV.filter((n) => !n.primary).map((n) => <li key={n.key}><a href={`/${locale}${n.href}`} className={link}>{tn(n.key)}</a></li>)}
            <li><a href={`/${locale}/pricing`} className={link}>{tn("pricing")}</a></li>
            <li><a href={`/${locale}/login`} className={link}>{tn("login")}</a></li>
          </ul>
        </nav>
        <nav aria-label={tl("eyebrow")} className="col-span-2 md:col-span-1">
          <p className={col}>{tl("eyebrow")}</p>
          <ul className="grid grid-cols-2 gap-x-6 md:block">{FOOTER_LEGAL.map((s) => <li key={s}><a href={`/${locale}/legal/${s}`} className={link}>{tl(s)}</a></li>)}</ul>
        </nav>
      </div>
      <div className="border-t border-white/10 bg-black/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs md:flex-row md:justify-between md:px-8">
          <p>© {formatYear(new Date(), locale)} {locale === "fa" ? brand.nameFa : brand.name}. {t("rights")}</p>
          <p className="text-gold-light">{t("noAdvice")}</p>
        </div>
      </div>
    </footer>
  );
}
