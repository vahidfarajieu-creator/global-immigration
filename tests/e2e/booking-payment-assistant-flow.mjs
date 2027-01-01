// End-to-end for phases 10 and 11: a visitor signs up, books a consultation with a listed professional, the
// professional confirms it with a meeting link, the client pays an issued Rial invoice through the local test
// gateway (no real money), and asks the public assistant a question. Needs a dev server whose APP_URL matches
// BASE_URL, with DEV_MAIL_DIR set and no ZARINPAL_MERCHANT_ID. Seeds test rows directly: dev/test database only.
// Usage: BASE_URL=http://localhost:3100 DATABASE_MIGRATION_URL=postgres://… node tests/e2e/booking-payment-assistant-flow.mjs
import { chromium } from "playwright-core";
import postgres from "postgres";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const MAIL = process.env.DEV_MAIL_DIR ?? "/tmp/gi-mail";
const RUN = Date.now().toString(36);
const CLIENT = `book-${RUN}@example.test`;
const PRO = `bookpro-${RUN}@example.test`;
const PW = "booking passphrase 2027";
const sql = postgres(process.env.DATABASE_MIGRATION_URL, { max: 1 });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const serverErrors = [];
const newPage = async () => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on("response", (r) => { if (r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`); });
  return page;
};
async function mailTo(to) {
  for (let i = 0; i < 40; i++) {
    for (const f of (await readdir(MAIL).catch(() => [])).sort().reverse()) {
      const m = JSON.parse(await readFile(`${MAIL}/${f}`, "utf8"));
      if (m.to === to) return m;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no mail for " + to);
}
async function signIn(page, email) {
  await page.goto(`${BASE}/fa/login`);
  await page.getByLabel("ایمیل").fill(email);
  await page.getByLabel("رمز عبور").fill(PW);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.waitForURL(/\/fa\/(account|admin)/);
}
async function register(page, email, given, family) {
  await page.goto(`${BASE}/fa/register`);
  await page.getByLabel("نام", { exact: true }).fill(given);
  await page.getByLabel("نام خانوادگی").fill(family);
  await page.getByLabel("ایمیل").fill(email);
  await page.getByLabel("رمز عبور").fill(PW);
  await page.locator('input[name="privacy"]').check();
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await page.locator("p[role=status]").waitFor();
  await page.goto((await mailTo(email)).text.match(/https?:\/\/\S+/)[0]);
  await page.getByRole("button", { name: "ایمیلم را تأیید کن" }).click();
  await page.waitForURL(/verified=1/);
  await signIn(page, email);
}

// 0. The professional registers; the test seeds their verified listing and Saturday to Thursday hours.
const proPage = await newPage();
await register(proPage, PRO, "مشاور", `آزمایشی${RUN.slice(-3)}`);
const [{ id: proUser }] = await sql`select id from users where email = ${PRO}`;
const [{ id: admin }] = await sql`select u.id from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id where r.key in ('super_admin','platform_admin','compliance_admin') limit 1`;
await sql`insert into user_roles (user_id, role_id) select ${proUser}, id from roles where key = 'immigration_professional' on conflict do nothing`;
const slug = `e2e-book-${RUN}`;
const [{ id: proId }] = await sql`insert into professionals (user_id, slug, status, is_published, verified_at, verified_by) values (${proUser}, ${slug}, 'verified', true, now(), ${admin}) returning id`;
for (const wd of [1, 2, 3, 4, 6, 7]) await sql`insert into availability (professional_id, weekday, start_time, end_time, timezone) values (${proId}, ${wd}, '09:00', '17:00', 'Asia/Tehran')`;

// 1. A visitor signs up and books the first free time on the public profile.
const page = await newPage();
await register(page, CLIENT, "مراجع", `رزرو${RUN.slice(-3)}`);
await page.goto(`${BASE}/fa/professionals/${slug}`);
await page.getByRole("heading", { name: "رزرو وقت مشاوره" }).waitFor();
await page.getByRole("button", { name: "درخواست وقت" }).click();
await page.getByText("درخواست شما ثبت شد").waitFor();
await page.goto(`${BASE}/fa/account/appointments`);
await page.getByText("در انتظار تأیید").waitFor();
console.log("✓ booked");

// 2. The professional confirms with a meeting link; the client sees it.
await signIn(proPage, PRO);
await proPage.goto(`${BASE}/fa/account/appointments`);
await proPage.getByText(`مراجع: ${CLIENT}`).waitFor();
await proPage.getByPlaceholder("پیوند جلسه (اختیاری)").fill("https://meet.example.test/e2e");
await proPage.getByRole("button", { name: "تأیید وقت" }).click();
await proPage.getByText("تأیید شده").first().waitFor();
await page.reload();
await page.getByRole("link", { name: "ورود به جلسهٔ آنلاین" }).waitFor();
console.log("✓ confirmed with meeting link");

// 3. An issued Rial invoice is paid online through the test gateway.
const [{ id: clientId }] = await sql`select c.id from clients c join users u on u.id = c.user_id where u.email = ${CLIENT}`;
const number = `E2E-${RUN}`;
await sql`insert into invoices (number, client_id, status, currency, subtotal, total, issued_at) values (${number}, ${clientId}, 'issued', 'IRR', 25000000, 25000000, now())`;
await page.goto(`${BASE}/fa/account/invoices`);
await page.getByRole("row", { name: new RegExp(number) }).getByRole("button", { name: "پرداخت آنلاین" }).click();
await page.getByText("پرداخت با موفقیت انجام شد").waitFor();
await page.getByRole("row", { name: new RegExp(number) }).getByText("پرداخت شده").waitFor();
const [inv] = await sql`select status, amount_paid from invoices where number = ${number}`;
assert.equal(inv.status, "paid");
console.log("✓ paid through the test gateway");

// 4. The assistant answers a question (sources-only mode when no model is configured).
await page.goto(`${BASE}/fa/assistant`);
await page.locator("textarea[name=q]").fill("مدارک لازم برای ویزای کار آلمان چیست؟");
await page.getByRole("button", { name: "بپرس" }).click();
await page.waitForURL(/\/fa\/assistant\?c=/);
await page.getByText("مدارک لازم برای ویزای کار آلمان چیست؟").waitFor();
console.log("✓ assistant conversation saved");

assert.deepEqual(serverErrors, []);
await browser.close();
await sql.end();
console.log("booking, payment and assistant flow passed");
