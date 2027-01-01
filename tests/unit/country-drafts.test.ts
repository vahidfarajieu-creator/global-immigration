import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUNTRY_SEED, CURRENCY_SEED } from "@/data/countries.seed";
import { COUNTRY_DRAFTS } from "@/data/country-drafts";
import { COUNTRY_PHOTOS, PHOTO_LICENCES, countryPhotoUrl } from "@/data/country-photos";
import { changeSummary, countrySummary, openPoints, routeSections, routeSourceKeys } from "@/modules/intelligence/draft-loader";

const persian = /[\u0600-\u06FF]/;
const isos = COUNTRY_SEED.map((c) => c.iso as string);

describe("country drafts", () => {
  it("cover every country on the site, once", () => {
    expect(COUNTRY_DRAFTS.map((d) => d.iso)).toEqual(isos);
  });

  it.each(COUNTRY_DRAFTS.map((d) => [d.iso, d] as const))("%s: every text is bilingual, sourced and within the editor's limits", (_iso, d) => {
    const cited = [d.intro, ...d.iranians, ...d.routes.flatMap((r) => Object.values(r.sections))];
    for (const c of cited) {
      expect(c[0]).toMatch(persian);
      expect(c[1]).not.toMatch(persian);
      expect(c.length, c[1]).toBeGreaterThan(2);
      for (const key of c.slice(2)) expect(d.sources[key as string], `${d.iso}: ${key}`).toBeDefined();
    }
    for (const lang of ["fa", "en"] as const) {
      expect(countrySummary(d, lang).length).toBeLessThanOrEqual(4000);
      for (const r of d.routes) expect(Object.keys(routeSections(d, r, lang) ?? {})).toContain("overview");
    }
    expect(d.iranians.length).toBeGreaterThan(0);
    expect(d.routes.length).toBeGreaterThan(0);
    expect(new Set(d.routes.map((r) => r.slug)).size).toBe(d.routes.length);
    for (const r of d.routes) {
      expect(changeSummary(d, r)).toContain("written by AI");
      expect(r.authority ?? 0).toBeLessThan(d.authorities.length);
      for (const x of [...r.requirements.map((q) => q.text), ...r.fees.map((f) => f.label)]) {
        expect(x[0]).toMatch(persian);
        expect(x[1]).not.toMatch(persian);
        expect(Math.max(x[0].length, x[1].length)).toBeLessThanOrEqual(460);
      }
      for (const q of r.requirements) expect(q.code).toMatch(/^[a-z0-9_]{2,80}$/);
      for (const f of r.fees) {
        expect(f.amount).toMatch(/^\d{1,12}(\.\d{1,2})?$/);
        expect(CURRENCY_SEED.map((c) => c[0] as string)).toContain(f.currency);
      }
      for (const key of routeSourceKeys(r)) expect(d.sources[key], `${d.iso} ${r.slug}: ${key}`).toBeDefined();
    }
  });

  it("every source is an https page with a real check date, and none is left unused", () => {
    for (const d of COUNTRY_DRAFTS) {
      const used = new Set([...d.intro.slice(2), ...d.iranians.flatMap((c) => c.slice(2)), ...d.routes.flatMap(routeSourceKeys)]);
      for (const [key, s] of Object.entries(d.sources)) {
        expect(new URL(s.url).protocol).toBe("https:");
        expect(s.checked).toMatch(/^202[67]-\d{2}-\d{2}$/);
        expect(s.checked <= "2027-01-01").toBe(true);
        expect(used.has(key), `${d.iso}: source "${key}" is not used`).toBe(true);
      }
    }
  });

  it("a route with an unsettled source has open points, so it can't go to review by itself", () => {
    const gb = COUNTRY_DRAFTS.find((d) => d.iso === "GB")!;
    const route = gb.routes[0]!;
    const key = routeSourceKeys(route)[0]!;
    const unsettled = { ...gb, sources: { ...gb.sources, [key]: { ...gb.sources[key]!, recheck: "the copy read had no date" } } };
    expect(openPoints(unsettled, route).join(" ")).toContain("the copy read had no date");
  });
});

describe("country photos", () => {
  it.each(isos)("%s has a photo in both sizes, a credit and a licence that allows commercial use", (iso) => {
    const p = COUNTRY_PHOTOS[iso]!;
    expect(p.author.length).toBeGreaterThan(1);
    expect(p.alt.fa).toMatch(persian);
    expect(PHOTO_LICENCES[p.licence]).toMatch(/^https:\/\/creativecommons\.org\//);
    expect(p.licence).not.toMatch(/NC|ND/);
    expect(p.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    for (const small of [true, false]) {
      const file = `public${countryPhotoUrl(iso, small)}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(small ? 90_000 : 420_000);
    }
  });
});
