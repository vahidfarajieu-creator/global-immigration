/**
 * Structural seed only: ISO code, region, default currency. Deliberately contains NO legal requirements,
 * fees, authorities or URLs. Those are added in Phase 3 by content editors from official sources and must
 * pass compliance verification before publication.
 */
export const COUNTRY_SEED = [
  { iso: "US", region: "north_america", currency: "USD" },
  { iso: "CA", region: "north_america", currency: "CAD" },
  { iso: "GB", region: "europe", currency: "GBP" },
  { iso: "IE", region: "europe", currency: "EUR" },
  { iso: "DE", region: "europe", currency: "EUR" },
  { iso: "FR", region: "europe", currency: "EUR" },
  { iso: "ES", region: "europe", currency: "EUR" },
  { iso: "PT", region: "europe", currency: "EUR" },
  { iso: "NL", region: "europe", currency: "EUR" },
  { iso: "IT", region: "europe", currency: "EUR" },
  { iso: "CH", region: "europe", currency: "CHF" },
  { iso: "AU", region: "oceania", currency: "AUD" },
  { iso: "NZ", region: "oceania", currency: "NZD" },
  { iso: "AE", region: "middle_east", currency: "AED" },
  { iso: "SA", region: "middle_east", currency: "SAR" },
  { iso: "QA", region: "middle_east", currency: "QAR" },
  { iso: "SG", region: "asia", currency: "SGD" },
  { iso: "JP", region: "asia", currency: "JPY" },
  { iso: "KR", region: "asia", currency: "KRW" },
] as const;

export const CURRENCY_SEED = [
  ["IRR", 0], ["USD", 2], ["CAD", 2], ["GBP", 2], ["EUR", 2], ["CHF", 2], ["AUD", 2], ["NZD", 2],
  ["AED", 2], ["SAR", 2], ["QAR", 2], ["SGD", 2], ["JPY", 0], ["KRW", 0],
] as const;
