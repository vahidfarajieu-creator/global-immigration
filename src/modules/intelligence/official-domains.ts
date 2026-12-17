/**
 * Government domain suffixes per country, used to flag whether a URL looks official.
 * A match is a hint, not proof: compliance still verifies every source by hand.
 * A URL outside this list can be saved but is marked "domain not recognised" until compliance verifies it.
 * Review this list with your compliance team; add agency domains as they are confirmed.
 */
export const OFFICIAL_DOMAINS: Record<string, readonly string[]> = {
  US: [".gov"],
  CA: ["canada.ca", ".gc.ca"],
  GB: [".gov.uk"],
  IE: [".gov.ie", "irishimmigration.ie"],
  DE: [".bund.de", "auswaertiges-amt.de", "make-it-in-germany.com"],
  FR: [".gouv.fr"],
  ES: [".gob.es"],
  PT: [".gov.pt"],
  NL: ["ind.nl", "government.nl", ".overheid.nl", "rijksoverheid.nl"],
  IT: [".gov.it", "esteri.it", "interno.gov.it"],
  CH: [".admin.ch"],
  AU: [".gov.au"],
  NZ: [".govt.nz"],
  AE: [".gov.ae", "u.ae"],
  SA: [".gov.sa"],
  QA: [".gov.qa"],
  SG: [".gov.sg"],
  JP: [".go.jp"],
  KR: [".go.kr"],
};

export function isOfficialDomain(iso: string, rawUrl: string): boolean {
  let host: string;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  return (OFFICIAL_DOMAINS[iso.toUpperCase()] ?? []).some((d) => (d.startsWith(".") ? host.endsWith(d) : host === d || host.endsWith(`.${d}`)));
}
