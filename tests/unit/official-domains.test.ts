import { describe, expect, it } from "vitest";
import { isOfficialDomain, OFFICIAL_DOMAINS } from "@/modules/intelligence/official-domains";
import { COUNTRY_SEED } from "@/data/countries.seed";

describe("official domain hints", () => {
  it("covers every seeded country", () => {
    for (const c of COUNTRY_SEED) expect(OFFICIAL_DOMAINS[c.iso]?.length).toBeGreaterThan(0);
  });
  it("accepts official hosts and subdomains", () => {
    expect(isOfficialDomain("CA", "https://www.canada.ca/en/immigration")).toBe(true);
    expect(isOfficialDomain("GB", "https://www.gov.uk/browse/visas-immigration")).toBe(true);
    expect(isOfficialDomain("US", "https://www.uscis.gov/")).toBe(true);
    expect(isOfficialDomain("NL", "https://ind.nl/en")).toBe(true);
  });
  it("rejects look-alikes, http, and other countries' domains", () => {
    expect(isOfficialDomain("CA", "https://canada.ca.evil.example/")).toBe(false);
    expect(isOfficialDomain("CA", "https://notcanada.ca/")).toBe(false);
    expect(isOfficialDomain("CA", "http://www.canada.ca/")).toBe(false);
    expect(isOfficialDomain("GB", "https://www.canada.ca/")).toBe(false);
    expect(isOfficialDomain("US", "https://gov.example.com/")).toBe(false);
    expect(isOfficialDomain("US", "not a url")).toBe(false);
  });
});
