// Opens every page as every kind of user, in Persian and English, on a phone and a desktop, and fails on server errors,
// browser errors, a missing main heading, texts that were never written, or pages wider than the phone.
// Usage: BASE_URL=http://localhost:3100 DATABASE_MIGRATION_URL=postgres://… node tests/e2e/all-pages.mjs
import { chromium, devices } from "playwright-core";
import postgres from "postgres";
import { sampleData } from "./sample-data.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const sql = postgres(process.env.DATABASE_MIGRATION_URL, { max: 1, onnotice: () => {} });
const s = await sampleData(sql);
const A = (...p) => p.map((x) => `/account${x}`), S = (...p) => p.map((x) => `/admin${x}`);
const PAGES = {
  visitor: ["", "/countries", "/countries/ca", "/eligibility", "/eligibility?country=CA", "/assistant", "/professionals", `/professionals/${s.slug}`, "/employers", "/services", "/pricing", "/knowledge", "/news", "/faq", "/about", "/contact", "/login", "/register", "/forgot-password", "/legal/privacy", "/legal/terms", "/status"],
  client: A("", "/messages", `/messages/${s.conv.case}`, `/messages/${s.conv.support}`, "/documents", "/checklist", "/cases", `/cases/${s.caseRef}`, "/appointments", "/invoices", `/invoices/${s.invoices[0]}`, `/invoices/${s.invoices[1]}`, "/notifications", "/records", "/security", "/organisation").concat(`/professionals/${s.slug}`),
  pro: A("", "/professional", "/business", "/appointments", "/messages", `/messages/${s.conv.enquiry}`, "/notifications"),
  hr: A("", "/employer", `/employer/${s.orgId}`, "/messages", `/messages/${s.conv.employer}`, `/invoices/${s.invoices[2]}`).concat(`/eligibility?org=${s.orgId}&who=test`),
  employee: A("", "/organisation", "/notifications"),
  admin: S("", "/messages", `/messages/${s.conv.support}`, "/appointments", "/clients", `/clients/${s.clientId}`, "/documents", "/sources", "/refunds", "/commissions", "/prices", "/subscriptions", "/reconciliation", "/reports", "/audit", "/security", "/emails", "/compliance", "/settings", "/ai", "/translations", "/assistants", "/users", `/users/${s.id.client}`, "/cases", `/cases/${s.caseId}`, "/professionals", `/professionals/${s.proId}`, "/invoices", "/data-requests", "/content", "/content/new", "/enquiries", "/organisations", "/countries", "/countries/ca", "/ai-review"),
  compliance: S("", "/audit", "/compliance", "/security", "/data-requests", "/reports", "/sources"),
  finance: S("", "/refunds", "/commissions", "/prices", "/subscriptions", "/reconciliation", "/reports", "/invoices"),
  caseworker: S("", "/cases", `/cases/${s.caseId}`, "/messages", `/messages/${s.conv.case}`, "/assistants"),
};
const RAW_KEY = /\b(?:ops|msgs|assistants|biz|emp|billing|account|employer|eligibility|cases|documents|admin|nav|home|contact|pricing|professionals)\.[a-z][A-Za-z_]*(?:\.[A-Za-z_]+)+/;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const problems = [];
let opened = 0, offered = 0;
const only = process.env.ONLY?.split(",");
await Promise.all([["phone", { ...devices["Pixel 7"], deviceScaleFactor: 1 }], ["desktop", { viewport: { width: 1280, height: 900 } }]].map(async ([mode, options]) => {
  for (const [who, paths] of Object.entries(PAGES)) {
    if (only && !only.includes(who)) continue;
    const ctx = await browser.newContext(options);
    if (s.cookies[who]) await ctx.addCookies([{ name: "gi_session", value: s.cookies[who], url: BASE }]);
    const page = await ctx.newPage();
    let at = "";
    const report = (m) => problems.push(`${mode} ${who} ${at}: ${m}`);
    page.on("pageerror", (e) => report(`browser error ${e.message.slice(0, 200)}`));
    page.on("console", (m) => { if (m.type() === "error") report(`console ${m.text().slice(0, 200)}`); });
    for (const locale of ["fa", "en"]) for (const p of paths) {
      at = `/${locale}${p}`;
      const r = await page.goto(BASE + at, { waitUntil: "load" }).catch((e) => (report(e.message.slice(0, 120)), null));
      if (!r) continue;
      opened++;
      if (r.status() !== 200) report(`status ${r.status()}`);
      const wanted = new URL(BASE + at).pathname.replace(/\/$/, "");
      if (new URL(page.url()).pathname.replace(/\/$/, "") !== wanted) report(`went to ${page.url().replace(BASE, "")}`);
      const f = await page.evaluate(() => ({ h1: document.querySelectorAll("h1").length, text: document.body.innerText, over: document.documentElement.scrollWidth - innerWidth, unnamed: [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea")].filter((e) => e.checkVisibility() && !(e.textContent.trim() || e.getAttribute("aria-label") || e.getAttribute("title") || e.labels?.length || e.getAttribute("placeholder") || e.querySelector("img[alt]"))).map((e) => e.outerHTML.slice(0, 120)) }));
      if (f.h1 !== 1) report(`${f.h1} main headings`);
      if (f.over > 1) report(`page is ${f.over}px too wide`);
      const raw = f.text.match(RAW_KEY);
      if (raw) report(`missing text ${raw[0]}`);
      if (f.unnamed.length) report(`control without a name ${f.unnamed[0]}`);
    }
    await ctx.close();
  }
  // Every link in the staff menu and on the staff home must open for the person who is shown it.
  if (mode === "desktop") for (const who of ["admin", "platform", "compliance", "finance", "caseworker", "editor"]) {
    if (only && !only.includes(who)) continue;
    const ctx = await browser.newContext(options);
    await ctx.addCookies([{ name: "gi_session", value: s.cookies[who], url: BASE }]);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/fa/admin`);
    const links = await page.evaluate(() => [...new Set([...document.querySelectorAll("nav a[href], main a[href]")].map((a) => a.href))].filter((h) => h.startsWith(location.origin + "/fa/admin")));
    if (links.length < 3) problems.push(`${who}: only ${links.length} links in the staff menu`);
    for (const link of links) {
      const r = await page.goto(link);
      offered++;
      if (r.status() !== 200 || page.url().includes("/forbidden")) problems.push(`${who} is offered ${link.replace(BASE, "")} but may not open it`);
    }
    await ctx.close();
  }
}));
await browser.close();
await sql.end();
console.log(`${opened} pages opened, ${offered} staff links followed`);
if (problems.length) { console.log([...new Set(problems)].join("\n")); process.exit(1); }
console.log("all pages fine");
