import { getTranslations } from "next-intl/server";
import { PHOTO_LICENCES, countryPhoto, countryPhotoUrl } from "@/data/country-photos";
import type { Locale } from "@/i18n/locales";

/** Decorative photo for a country card. The credit is on the country's own page, which the card links to. */
export function CountryThumb({ iso, className = "" }: { iso: string; className?: string }) {
  if (!countryPhoto(iso)) return null;
  // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; served from our own server
  return <img src={countryPhotoUrl(iso, true)} alt="" width={640} height={360} loading="lazy" decoding="async" className={`aspect-video w-full object-cover ${className}`} />;
}

/** Country photo with the credit its licence requires. */
export async function CountryFigure({ iso, locale }: { iso: string; locale: Locale }) {
  const p = countryPhoto(iso);
  if (!p) return null;
  const t = await getTranslations("countries");
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; served from our own server */}
      <img
        src={countryPhotoUrl(iso)}
        srcSet={`${countryPhotoUrl(iso, true)} 640w, ${countryPhotoUrl(iso)} 1600w`}
        sizes="(min-width: 1024px) 60vw, 100vw"
        alt={locale === "fa" ? p.alt.fa : p.alt.en}
        width={1600}
        height={900}
        className="aspect-video w-full rounded-[var(--radius-md)] object-cover shadow-sm"
      />
      <figcaption className="mt-2 text-xs leading-6 text-muted">
        {t("photoBy")}: <a href={p.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4"><bdi dir="ltr">{p.author}</bdi></a>
        {" · "}
        <a href={PHOTO_LICENCES[p.licence]} target="_blank" rel="noopener noreferrer license" className="underline underline-offset-4"><bdi dir="ltr">{p.licence}</bdi></a>
        {" · "}
        {t("photoCropped")}
      </figcaption>
    </figure>
  );
}
