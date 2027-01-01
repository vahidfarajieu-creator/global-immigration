/** Country flag, served from our own server (flag-icons, MIT). Decorative: the country name is always printed next to it. */
const AVAILABLE = new Set(["US", "CA", "GB", "IE", "DE", "FR", "ES", "PT", "NL", "IT", "CH", "AU", "NZ", "AE", "SA", "QA", "SG", "JP", "KR"]);

export function Flag({ iso, className = "h-8 w-11" }: { iso: string; className?: string }) {
  const code = iso.toUpperCase();
  if (!AVAILABLE.has(code)) {
    return <span aria-hidden="true" dir="ltr" className={`inline-flex shrink-0 items-center justify-center rounded-[5px] bg-ink text-[11px] font-bold tracking-wide text-gold ${className}`}>{code}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- small static SVG; the image optimiser does not apply to SVG
  return <img src={`/flags/${code.toLowerCase()}.svg`} alt="" width={44} height={33} loading="lazy" className={`shrink-0 rounded-[5px] object-cover shadow-sm ring-1 ring-black/10 ${className}`} />;
}
