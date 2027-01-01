import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseAnswer, OBJECTIVES, QUESTIONS } from "@/modules/eligibility/questions";
import { validatePasswordStrength } from "@/modules/identity/password";
import { scrubError, scrubPath } from "@/modules/platform/scrub";
import { flatten, placeholders, type Tree } from "@/modules/platform/translations";
import { viewPath } from "@/modules/platform/views";

const messages = (l: string) => flatten(JSON.parse(readFileSync(`messages/${l}.json`, "utf8")) as Tree);

describe("site texts", () => {
  const fa = messages("fa"), en = messages("en");
  it("has the same texts in Persian and English", () => {
    expect(Object.keys(fa).filter((k) => !(k in en))).toEqual([]);
    expect(Object.keys(en).filter((k) => !(k in fa))).toEqual([]);
  });
  it("keeps the same {placeholders} in both languages", () => {
    const top = (s: string) => (s.includes("plural") || s.includes("select") ? "" : placeholders(s));
    expect(Object.keys(fa).filter((k) => top(fa[k]!) !== top(en[k]!))).toEqual([]);
  });
  it("has a label for every eligibility question and choice", () => {
    for (const q of QUESTIONS) {
      expect(en[`eligibility.q.${q.key}.label`], q.key).toBeTruthy();
      if (!q.countries) for (const c of q.choices ?? []) expect(en[`eligibility.choices.${c}`], c).toBeTruthy();
    }
  });
});

describe("page counter", () => {
  it("counts public pages only and never made-up ones", () => {
    expect(viewPath("/fa", ["fa", "en"])).toEqual({ locale: "fa", path: "/" });
    expect(viewPath("/en/countries/CA/work", ["fa", "en"])).toEqual({ locale: "en", path: "/countries/CA/work" });
    for (const bad of ["/de/countries", "/fa/account/cases", "/fa/admin", "/fa/made-up", "//evil", "/fa/<script>", "https://x.y/fa", ""]) expect(viewPath(bad, ["fa", "en"]), bad).toBeNull();
  });
});

describe("error log", () => {
  it("removes addresses, secrets, ids and query values", () => {
    const s = scrubError('Failed query: insert into users\nparams: a@b.com,secret');
    expect(s).toBe("Failed query: insert into users params: [removed]");
    expect(scrubError("mail to ali@example.com token=abc123 failed")).toBe("mail to [email] token=[removed] failed");
    expect(scrubPath("/fa/account/invoices/6f1d1b0e-2f6e-4f2b-9a0c-3f6f0e6b7c11?token=zzz")).toBe("/fa/account/invoices/[id]");
  });
});

describe("eligibility answers", () => {
  const q = (k: string) => QUESTIONS.find((x) => x.key === k)!;
  it("accepts only known goals and country codes", () => {
    expect(parseAnswer(q("nationality"), "ir")).toBe("IR");
    expect(parseAnswer(q("nationality"), "XX")).toBeUndefined();
    expect(OBJECTIVES.every((o) => parseAnswer(q("objective"), o) === o)).toBe(true);
    expect(parseAnswer(q("occupation"), "astronaut")).toBeUndefined();
  });
});

describe("password rules", () => {
  it("refuses long passwords that are still easy to guess, and accepts ordinary passphrases", () => {
    for (const pw of ["Password12345", "qwertyuiop12", "123456789012", "abcabcabcabcabc", "GlobalImmigration1", "AmitisAzar1405"]) expect(validatePasswordStrength(pw), pw).toBe("too_simple");
    for (const pw of ["booking passphrase 2027", "Release-Test-Passw0rd-9", "چای سبز با نان داغ"]) expect(validatePasswordStrength(pw), pw).toBeNull();
  });
});
