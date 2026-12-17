import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { Markdown } from "@/components/content/markdown";
import { JsonLd } from "@/components/content/json-ld";
import { splitFaq } from "@/modules/content/faq";
import { draftInput, createArticleInput } from "@/modules/content/service";
import { validatePasswordStrength } from "@/modules/identity/password";
import { rateLimit, _resetRateLimits } from "@/lib/rate-limit";

const md = (s: string) => renderToStaticMarkup(createElement(Markdown, { source: s }));

describe("CMS markdown rendering is safe", () => {
  it("does not render raw HTML or scripts", () => {
    const html = md('Hello <script>alert(1)</script> <img src=x onerror="alert(1)">');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;"); // shown as inert text
  });
  it("neutralises javascript: links and marks external links", () => {
    expect(md("[x](javascript:alert(1))")).not.toContain("javascript:");
    expect(md("[gov](https://www.canada.ca)")).toContain('rel="noopener noreferrer nofollow"');
    expect(md("[c](/fa/contact)")).toContain('href="/fa/contact"');
  });
  it("renders headings, bold and lists", () => {
    const html = md("## عنوان\n\n**پررنگ**\n\n- یک\n- دو");
    expect(html).toContain("<h2>عنوان</h2>");
    expect(html).toContain("<strong>پررنگ</strong>");
    expect(html).toContain("<li>دو</li>");
  });
});

describe("JSON-LD", () => {
  it("cannot be broken out of with </script>", () => {
    const html = renderToStaticMarkup(createElement(JsonLd, { data: { name: "</script><script>alert(1)</script>" } }));
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe("FAQ parsing", () => {
  it("splits on ## headings and drops questions without answers", () => {
    const items = splitFaq("intro\n## Q1?\nA1 line\n\n## Q2\n\n## Q3\nA3");
    expect(items).toEqual([{ question: "Q1?", answer: "A1 line" }, { question: "Q3", answer: "A3" }]);
  });
});

describe("validation", () => {
  it("slugs are lowercase, hyphenated", () => {
    expect(createArticleInput.safeParse({ type: "page", slug: "study-in-canada" }).success).toBe(true);
    expect(createArticleInput.safeParse({ type: "page", slug: "../etc" }).success).toBe(false);
    expect(createArticleInput.safeParse({ type: "page", slug: "Study" }).success).toBe(false);
  });
  it("drafts only accept supported locales", () => {
    const base = { articleId: "00000000-0000-4000-8000-000000000001", title: "Title", body: "x" };
    expect(draftInput.safeParse({ ...base, locale: "fa" }).success).toBe(true);
    expect(draftInput.safeParse({ ...base, locale: "xx" }).success).toBe(false);
  });
  it("passwords need length and variety", () => {
    expect(validatePasswordStrength("short")).toBe("too_short");
    expect(validatePasswordStrength("aaaaaaaaaaaaaaaa")).toBe("too_simple");
    expect(validatePasswordStrength("a long Persian-friendly passphrase")).toBeNull();
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and resets after the window", () => {
    _resetRateLimits();
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, 0).allowed).toBe(true);
    expect(rateLimit("k", 3, 1000, 10).allowed).toBe(false);
    expect(rateLimit("k", 3, 1000, 1001).allowed).toBe(true);
  });
});
