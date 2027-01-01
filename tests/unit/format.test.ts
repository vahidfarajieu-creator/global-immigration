import { describe, expect, it } from "vitest";
import { formatDate, formatMoney } from "@/i18n/format";
import { LOCALES, LOCALE_CODES } from "@/i18n/locales";
import en from "../../messages/en.json";
import fa from "../../messages/fa.json";

describe("localisation", () => {
  it("renders Persian dates in the Solar Hijri calendar", () => {
    expect(formatDate("2026-12-13T09:00:00Z", "fa")).toContain("۱۴۰۵");
  });
  it("shows toman as IRR / 10 without changing stored value", () => {
    expect(formatMoney("150000000", "IRR", "fa", { toman: true })).toBe("۱۵٬۰۰۰٬۰۰۰ تومان");
  });
  it("marks Persian and Arabic as RTL", () => {
    expect((Object.keys(LOCALES) as (keyof typeof LOCALES)[]).filter((l) => LOCALES[l].dir === "rtl").sort()).toEqual(["ar", "fa"]);
  });
  it("offers only Persian and English to visitors for now", () => {
    expect(LOCALE_CODES).toEqual(["fa", "en"]);
  });
  it("has a Persian translation for every English key", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(fa).sort()).toEqual(keys(en).sort());
  });
});
