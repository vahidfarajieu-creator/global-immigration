import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-24 bg-ink text-sm text-white/70">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <p>© {new Date().getFullYear()} {brand.name}. {t("rights")}</p>
        <p className="text-gold-light">{t("synthetic")}</p>
      </div>
    </footer>
  );
}
