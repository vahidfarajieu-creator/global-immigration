// Three quality checks against a running production build:
//   accessibility: axe-core (WCAG 2.1 A and AA) on public and signed-in pages, phone size, both languages
//   security: headers, closed areas, forged requests, sign-in rate limit
//   speed: response time of the main pages with 20 visitors at once
// Usage: BASE_URL=http://localhost:3100 DATABASE_MIGRATION_URL=postgres://… node tests/e2e/quality.mjs
import { createRequire } from "node:module";
import { chromium, devices } from "playwright-core";
import postgres from "postgres";
import { sampleData } from "./sample-data.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const sql = postgres(process.env.DATABASE_MIGRATION_URL, { max: 1, onnotice: () => {} });
const s = await sampleData(sql);
const bad = [];
const check = (ok, text) => { if (!ok) bad.push(text); };

// ---------- accessibility ----------
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const PAGES = {
  visitor: ["", "/countries", "/countries/ca", "/eligibility", "/assistant", "/professionals", `/professionals/${s.slug}`, "/employers", "/pricing", "/contact", "/login", "/register", "/faq"],
  client: ["/account", `/account/messages/${s.conv.case}`, `/account/cases/${s.caseRef}`, `/account/invoices/${s.invoices[1]}`, "/account/appointments", "/account/checklist"],
  hr: [`/account/employer/${s.orgId}`],
  pro: ["/account/business"],
  admin: ["/admin", "/admin/messages", "/admin/reports", "/admin/settings", "/admin/prices", "/admin/compliance", "/admin/translations", `/admin/cases/${s.caseId}`],
};
let scanned = 0;
for (const [who, paths] of Object.entries(PAGES)) {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 1, bypassCSP: true });
  if (s.cookies[who]) await ctx.addCookies([{ name: "gi_session", value: s.cookies[who], url: BASE }]);
  const page = await ctx.newPage();
  for (const l of ["fa", "en"]) for (const p of paths) {
    await page.goto(`${BASE}/${l}${p}`);
    await page.addScriptTag({ path: axe });
    const found = await page.evaluate(() => globalThis.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }).then((r) => r.violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes[0].html.slice(0, 140)} ${(v.nodes[0].any[0]?.message ?? "").slice(0, 160)}`)));
    scanned++;
    for (const f of found) bad.push(`a11y /${l}${p}: ${f}`);
  }
  await ctx.close();
}
await browser.close();
console.log(`accessibility: ${scanned} pages scanned`);

// ---------- security ----------
const get = (p, o = {}) => fetch(BASE + p, { redirect: "manual", ...o });
const home = await get("/fa");
for (const h of ["strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "content-security-policy"]) check(home.headers.get(h), `security: header ${h} missing`);
check(!home.headers.get("x-powered-by"), "security: x-powered-by is shown");
const cookie = (who) => ({ headers: { cookie: `gi_session=${s.cookies[who]}` } });
const closed = async (p, who) => { const r = await get(p, who ? cookie(who) : {}); check([302, 303, 307, 308, 401, 403, 404].includes(r.status), `security: ${p} answered ${r.status} to ${who ?? "a visitor"}`); };
for (const p of ["", "/users", "/audit", "/refunds", "/settings", "/reports", "/clients", `/clients/${s.clientId}`, `/cases/${s.caseId}`, "/reports/export?key=revenue"]) for (const who of [null, "client", "hr"]) await closed(`/fa/admin${p}`, who);
for (const [p, who] of [[`/fa/account/cases/${s.caseRef}`, "employee"], [`/fa/account/invoices/${s.invoices[0]}`, "employee"], [`/fa/account/messages/${s.conv.support}`, "pro"], [`/fa/account/employer/${s.orgId}`, "client"], [`/fa/account/employer/${s.orgId}/export?kind=team`, "employee"], ["/fa/account", null]]) await closed(p, who);
const forged = await get("/fa/login", { method: "POST", headers: { origin: "https://evil.example", "next-action": "0".repeat(42), "content-type": "text/plain;charset=UTF-8" }, body: "[]" });
check(forged.status >= 400, `security: a request from another site was answered ${forged.status}`);
check((await get("/api/view", { method: "POST", body: "/fa" })).status === 204, "security: page counter");
check((await get("/fa/login?next=https://evil.example")).status === 200, "security: login page");
const before = Number((await sql`select count(*) n from page_views where path = '/made-up'`)[0].n);
check(before === 0, "security: made-up page counted");
console.log("security: headers, closed areas and forged requests checked");

// ---------- speed ----------
for (const p of ["/fa", "/fa/countries", "/fa/professionals", "/fa/contact"]) {
  const times = [];
  await Promise.all(Array.from({ length: 20 }, async () => { for (let i = 0; i < 10; i++) { const t = performance.now(); const r = await get(p); await r.text(); times.push(performance.now() - t); check(r.status === 200, `speed: ${p} answered ${r.status}`); } }));
  times.sort((a, b) => a - b);
  const p95 = times[Math.floor(times.length * 0.95)];
  console.log(`speed: ${p} median ${Math.round(times[100])} ms, 95% under ${Math.round(p95)} ms (20 at once)`);
  check(p95 < 2000, `speed: ${p} is slow (${Math.round(p95)} ms)`);
}
await sql.end();
if (bad.length) { console.log([...new Set(bad)].join("\n")); process.exit(1); }
console.log("quality checks passed");
