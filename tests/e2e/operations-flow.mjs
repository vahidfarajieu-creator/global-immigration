// The daily work of the site in a real browser: messages both ways, booking a priced service, an HR check, an employee
// document list, staff settings and texts that change the public site, a refund by two people, and the Excel reports.
// Usage: BASE_URL=http://localhost:3100 DATABASE_MIGRATION_URL=postgres://… node tests/e2e/operations-flow.mjs
import { chromium } from "playwright-core";
import postgres from "postgres";
import assert from "node:assert/strict";
import { sampleData } from "./sample-data.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const sql = postgres(process.env.DATABASE_MIGRATION_URL, { max: 1, onnotice: () => {} });
const s = await sampleData(sql);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const serverErrors = [];
const as = async (who) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (who) await ctx.addCookies([{ name: "gi_session", value: s.cookies[who], url: BASE }]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  page.on("response", (r) => { if (r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`); });
  return page;
};
const go = (page, p) => page.goto(`${BASE}${p}`);

// 1. Client writes in the case thread, the caseworker sees it and answers, the client reads the answer.
const client = await as("client"), worker = await as("caseworker");
await go(client, `/en/account/messages/${s.conv.case}`);
await client.locator("textarea[name=body]").fill("Is my passport scan readable?");
await client.getByRole("button", { name: "Send", exact: true }).click();
await client.getByText("Is my passport scan readable?").waitFor();
await go(worker, `/en/admin/messages/${s.conv.case}`);
await worker.getByText("Is my passport scan readable?").waitFor();
await worker.locator("textarea[name=body]").fill("Yes, it is fine.");
await worker.getByRole("button", { name: "Send", exact: true }).click();
await worker.getByText("Yes, it is fine.").waitFor();
await go(client, "/en/account/messages");
await client.getByText("1 new").first().waitFor();
await go(client, `/en/account/messages/${s.conv.case}`);
await client.getByText("Yes, it is fine.").waitFor();
const stranger = await as("employee");
assert.equal((await go(stranger, `/en/account/messages/${s.conv.case}`)).status(), 404);
console.log("✓ messages both ways, closed to others");

// 2. Documents check and case thread from the client's case page.
await go(client, `/en/account/cases/${s.caseRef}`);
await client.getByRole("button", { name: "Check my documents" }).click();
await client.getByRole("heading", { name: "Document completeness" }).waitFor();
await client.getByText("Still missing").waitFor();
console.log("✓ document check");

// 3. A question to the adviser and a booking of their priced service.
await go(client, `/en/professionals/${s.slug}`);
await client.locator("#ask input[name=subject]").fill("Study permit");
await client.locator("#ask textarea[name=body]").fill("Do you work with students?");
await client.locator("#ask").getByRole("button", { name: "Send" }).click();
await client.getByText("Your question was sent.").waitFor();
const [{ id: svc }] = await sql`select id from professional_services where professional_id = ${s.proId}`;
assert.equal(await client.locator("#book select[name=serviceId]").inputValue(), svc);
await client.locator("#book").getByRole("button", { name: "Request this time" }).click();
await client.getByText("Your request was sent.").waitFor();
const [booked] = await sql`select extract(epoch from ends_at - starts_at)::int as sec from appointments where professional_id = ${s.proId} and status = 'requested'`;
assert.equal(booked.sec, 3600);
const pro = await as("pro");
await go(pro, "/en/account/business");
await pro.getByText("Study permit").waitFor();
await pro.locator("input[name=titleFa]").fill("بررسی مدارک");
await pro.locator("input[name=price]").fill("۵٬۰۰۰٬۰۰۰");
await pro.getByRole("button", { name: "Add service" }).click();
await pro.getByText("بررسی مدارک").waitFor();
const ics = await client.request.get(`${BASE}/en/account/appointments/${(await sql`select id from appointments where professional_id = ${s.proId} and status = 'confirmed'`)[0].id}/ics`);
assert.match(await ics.text(), /BEGIN:VCALENDAR[\s\S]*Sample consultation/);
console.log("✓ question, booking, services, calendar file");

// 4. Employer: reports only for HR, messages, assistant.
const hr = await as("hr");
await go(hr, `/en/account/employer/${s.orgId}`);
await hr.getByText(`GI-${s.run.toUpperCase()}-2: 1 missing`).waitFor();
const csv = await hr.request.get(`${BASE}/en/account/employer/${s.orgId}/export?kind=permits`);
assert.equal(csv.status(), 200);
assert.match(await csv.text(), /امیر نمونه/);
assert.equal((await stranger.request.get(`${BASE}/en/account/employer/${s.orgId}/export?kind=permits`)).status(), 403);
await hr.locator("form:has(input[name=question])").getByRole("button").click();
await hr.locator("#assistant").waitFor();
console.log("✓ employer reports and assistant");

// 5. Staff change the phone number, a notice and a site text; visitors see them. Booking can be switched off.
const admin = await as("admin"), visitor = await as(null);
await go(admin, "/en/admin/settings");
await admin.locator('[name="public.contact_phone"]').fill("021-12345678");
await admin.locator('[name="public.notice_en"]').fill("Closed on Friday (sample)");
await admin.locator('form:has([name="public.contact_phone"])').getByRole("button").first().click();
await admin.waitForURL(/ok=1/);
await go(visitor, "/en/contact");
await visitor.getByText("Closed on Friday (sample)").waitFor();
await visitor.getByText("021-12345678").first().waitFor();
const reportHref = await (await go(admin, "/en/admin/reports"), admin.locator('a[href*="/reports/export?key="]').first().getAttribute("href"));
const book = await admin.request.get(BASE + reportHref);
assert.equal(book.status(), 200);
assert.match(book.headers()["content-type"], /text\/csv/);
assert.equal((await client.request.get(BASE + reportHref)).status(), 403);
await go(admin, "/en/admin/settings");
await admin.locator('[name="public.booking_enabled"]').uncheck();
await admin.locator('form:has([name="public.contact_phone"])').getByRole("button").first().click();
await admin.waitForURL(/ok=1/);
await go(client, `/en/professionals/${s.slug}`);
await client.getByText("Booking is closed for now.").waitFor();
console.log("✓ settings reach the public site");

// 6. A refund needs a second person.
const fin = await as("finance");
await go(fin, "/en/admin/refunds");
const form = fin.locator("form:has(input[name=amount])").first();
const pick = await form.locator("select[name=paymentId] option").evaluateAll((o, n) => o.find((x) => x.textContent.includes(n))?.value, `INV-${s.run}-B`);
await form.locator("select[name=paymentId]").selectOption(pick);
await form.locator("input[name=amount]").fill("۱٬۰۰۰٬۰۰۰");
await form.locator("[name=reason]").fill("Sample refund");
await form.getByRole("button").click();
await fin.waitForURL(/ok=1/);
const row = (page) => page.getByRole("row", { name: new RegExp(`INV-${s.run}-B`) });
await row(fin).getByText("Waiting for another colleague").waitFor();
await go(admin, "/en/admin/refunds");
await row(admin).getByRole("button", { name: "Approve" }).click();
await admin.waitForURL(/ok=1/);
await row(admin).locator("input[name=reference]").fill("BANK-123");
await row(admin).getByRole("button", { name: "Money was returned" }).click();
await row(admin).getByText("BANK-123").waitFor();
console.log("✓ a refund needs a second person");

await sql`delete from platform_settings where key like 'public.%'`;
assert.deepEqual(serverErrors, []);
await browser.close();
await sql.end();
console.log("operations flow passed");
