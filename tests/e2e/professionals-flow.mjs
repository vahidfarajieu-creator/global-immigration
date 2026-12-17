// End-to-end: a lawyer signs up, builds a professional profile and uploads evidence; compliance checks it by hand,
// approves Canada and lists them; the public directory shows them; an admin assigns them to a Canadian case; then
// compliance suspends them and everything is withdrawn. Needs a dev server with LOCAL_STORAGE_DIR,
// DEV_SKIP_VIRUS_SCAN=true, DEV_MAIL_DIR and STAFF_MFA_REQUIRED=false. Test data only; dev/test database only.
// Usage: BASE_URL=http://localhost:3100 COMPLIANCE_EMAIL=... COMPLIANCE_PW=... ADMIN_EMAIL=... ADMIN_PW=... node tests/e2e/professionals-flow.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readdir, readFile, writeFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MAIL = process.env.DEV_MAIL_DIR ?? "/tmp/gi-mail";
const RUN = Date.now().toString(36);
const PRO = `pro-${RUN}@example.test`;
const CLIENT = `pro-client-${RUN}@example.test`;
const PW = "professional passphrase 2026";
const SURNAME = `تست${RUN.slice(-4)}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const shot = (page, name) => page.screenshot({ path: `/tmp/e2e-${name}.png`, fullPage: true });
const serverErrors = [];
const newPage = async (w = 1280) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
  page.on("response", (r) => { if (r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`); });
  return page;
};
async function mailTo(to) {
  for (let i = 0; i < 20; i++) {
    for (const f of (await readdir(MAIL).catch(() => [])).sort().reverse()) {
      const m = JSON.parse(await readFile(`${MAIL}/${f}`, "utf8"));
      if (m.to === to) return m;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no mail");
}
async function signIn(page, email, pw) {
  await page.goto(`${BASE}/fa/login`);
  await page.getByLabel("ایمیل").fill(email);
  await page.getByLabel("رمز عبور").fill(pw);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.waitForURL(/\/fa\/(account|admin)/);
}
async function registerUser(page, email, given, family) {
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
  await signIn(page, email, PW);
}
const section = (page, title) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const pdf = "/tmp/e2e-evidence.pdf";
await writeFile(pdf, Buffer.concat([Buffer.from("%PDF-1.4\n% test evidence, not a real document\n"), Buffer.alloc(800, 32)]));

// 0. A lawyer creates an account and starts a professional profile
const p = await newPage();
await registerUser(p, PRO, "سارا", SURNAME);
await p.goto(`${BASE}/fa/account/professional`);
await Promise.all([p.waitForURL(/ok=1/), p.getByRole("button", { name: "شروع پروفایل حرفه‌ای" }).click()]);
assert.ok(await p.getByText("هنوز ارسال نشده").isVisible());
console.log("✓ lawyer signed up and started a professional profile");

// 1. Profile, licence, country, language
const saveIn = async (title, fill, btn = "افزودن") => {
  const s = section(p, title);
  await fill(s);
  await s.getByRole("button", { name: btn }).click();
  await s.locator("p[role=status], p[role=alert]").first().waitFor().catch(() => {});
  await p.reload();
};
await saveIn("دربارهٔ شما", async (s) => {
  await s.getByLabel("توضیح به فارسی").fill("وکیل مهاجرت با ده سال سابقه در پرونده‌های کار و تحصیل کانادا. (داده آزمایشی)");
  await s.getByLabel("کار", { exact: true }).check();
  await s.getByLabel("تحصیل", { exact: true }).check();
}, "ذخیره");
await saveIn("مجوزها", async (s) => {
  await s.getByLabel("نهاد ناظر", { exact: true }).fill("College of Immigration and Citizenship Consultants (TEST)");
  await s.getByLabel("شماره مجوز", { exact: true }).fill(`R${RUN.toUpperCase()}`);
  await s.getByLabel("کشور نهاد ناظر").selectOption("CA");
  await s.getByLabel("پیوند به صفحهٔ شما در فهرست عمومی نهاد ناظر").fill("https://register.example.test/R1");
});
assert.ok(await section(p, "مجوزها").getByText(`R${RUN.toUpperCase()}`).isVisible());
await saveIn("کشورهایی که در آن‌ها فعالیت می‌کنید", async (s) => {
  await s.getByLabel("کشور مقصد").selectOption("CA");
  await s.getByLabel("مجوز مربوط").selectOption({ index: 1 });
});
await saveIn("زبان‌ها", async (s) => {
  await s.locator("select[name=languageCode]").selectOption("fa");
  await s.locator("select[name=proficiency]").selectOption("native");
});
{
  const s = section(p, "ارسال برای بررسی");
  assert.ok(await s.getByText("مدرک هویتی").isVisible());
  assert.equal(await s.getByRole("button", { name: "ارسال برای بررسی" }).count(), 0);
}
console.log("✓ profile, licence, country and language added; sending is blocked until evidence is uploaded");

// 2. Evidence and submission
for (const label of ["هویت (گذرنامه یا کارت ملی)", "گواهی مجوز"]) {
  const item = section(p, "مدارک").locator("li").filter({ hasText: label });
  await item.locator("input[type=file]").setInputFiles(pdf);
  await item.getByRole("button", { name: "بارگذاری" }).click();
  await item.getByText("در انتظار بررسی").waitFor();
}
await p.reload();
await Promise.all([p.waitForURL(/ok=1/), section(p, "ارسال برای بررسی").getByRole("button", { name: "ارسال برای بررسی" }).click()]);
await p.getByText("در حال بررسی").first().waitFor();
assert.equal(await section(p, "مجوزها").getByRole("button", { name: "افزودن" }).count(), 0, "licences frozen while checked");
await shot(p, "pro-submitted");
console.log("✓ evidence uploaded and profile sent; licences and evidence are frozen during the check");

// 3. Not public yet
const anon = await newPage();
await anon.goto(`${BASE}/fa/professionals`);
assert.equal(await anon.getByText(SURNAME).count(), 0);
console.log("✓ the directory does not show an unverified professional");

// 4. Compliance review
const c = await newPage();
await signIn(c, process.env.COMPLIANCE_EMAIL, process.env.COMPLIANCE_PW);
await c.goto(`${BASE}/fa/admin/professionals`);
await c.getByRole("link", { name: new RegExp(SURNAME) }).click();
await c.waitForURL(/admin\/professionals\/[0-9a-f-]{36}$/);
const reviewUrl = c.url();
assert.ok(await section(c, "تصمیم").getByRole("button", { name: "تأیید" }).isDisabled());
for (let i = 0; i < 2; i++) {
  await Promise.all([c.waitForURL(/ok=1/), section(c, "مدارک").getByRole("button", { name: "پذیرش" }).first().click()]);
  await c.goto(reviewUrl);
}
{
  const s = section(c, "کشورهایی که در آن‌ها فعالیت می‌کنید");
  await Promise.all([c.waitForURL(/ok=1/), s.getByRole("button", { name: "تأیید" }).click()]);
  await c.goto(reviewUrl);
}
await Promise.all([c.waitForURL(/ok=1/), section(c, "تصمیم").getByRole("button", { name: "تأیید" }).click()]);
await c.goto(reviewUrl);
await Promise.all([c.waitForURL(/ok=1/), section(c, "تصمیم").getByRole("button", { name: "نمایش در فهرست" }).click()]);
await c.goto(reviewUrl);
assert.ok(await c.getByText("در فهرست عمومی نمایش داده می‌شود.").isVisible());
await shot(c, "pro-review");
console.log("✓ compliance accepted identity and licence, approved Canada, verified and listed the professional");

// 5. Public directory
await anon.goto(`${BASE}/fa/professionals?country=CA`);
await anon.getByText(SURNAME).first().waitFor();
await anon.goto(`${BASE}/fa/professionals?country=DE`);
assert.equal(await anon.getByText(SURNAME).count(), 0);
await anon.goto(`${BASE}/fa/professionals?country=CA`);
await anon.getByRole("link", { name: new RegExp(SURNAME) }).click();
assert.ok(await anon.getByText(`R${RUN.toUpperCase()}`).isVisible());
assert.ok(await anon.getByRole("link", { name: "بررسی در فهرست رسمی" }).isVisible());
await shot(anon, "pro-public");
await anon.setViewportSize({ width: 390, height: 844 });
await anon.goto(`${BASE}/en/professionals`);
assert.equal(await anon.evaluate(() => document.documentElement.scrollWidth), 390);
await shot(anon, "pro-directory-mobile-en");
console.log("✓ directory lists them for Canada only, with the checked licence and register link; English mobile fits");

// 6. Assignment to a Canadian case
const cl = await newPage();
await registerUser(cl, CLIENT, "موکل", "آزمایشی");
const a = await newPage();
await signIn(a, process.env.ADMIN_EMAIL, process.env.ADMIN_PW);
await a.goto(`${BASE}/fa/admin/cases`);
{
  const s = section(a, "تشکیل پرونده");
  await s.getByLabel("ایمیل مشتری").fill(CLIENT);
  await s.getByLabel("کشور مقصد").selectOption("CA");
  await Promise.all([a.waitForURL(/\/admin\/cases\/[0-9a-f-]{36}\?ok=1/), s.getByRole("button", { name: "تشکیل پرونده" }).click()]);
}
const caseUrl = a.url().split("?")[0];
const reference = (await a.locator("h1 bdi").textContent()).trim();
{
  const s = section(a, "تیم پرونده");
  await s.getByLabel("سپردن به").selectOption(await s.getByLabel("سپردن به").locator("option", { hasText: PRO }).getAttribute("value"));
  await Promise.all([a.waitForURL(/ok=1/), s.getByRole("button", { name: "سپردن" }).click()]);
}
await p.goto(`${BASE}/fa/account`);
await p.getByRole("link", { name: "پرونده‌های موکلان من" }).click();
await p.getByRole("link", { name: reference }).waitFor();
await p.goto(caseUrl);
assert.ok(await p.getByText(CLIENT).isVisible());
assert.equal(await p.getByRole("link", { name: "محتوا", exact: true }).count(), 0, "professionals don't see staff-only areas");
await p.goto(`${BASE}/fa/admin/content`);
await p.waitForURL(/forbidden/);
console.log(`✓ admin assigned the professional to ${reference}; they see it but no staff-only pages`);

// 7. Suspension
await c.goto(reviewUrl);
await section(c, "تصمیم").getByLabel("توضیح").fill("مجوز منقضی شده است (آزمایشی)");
await Promise.all([c.waitForURL(/ok=1/), section(c, "تصمیم").getByRole("button", { name: "تعلیق" }).click()]);
await anon.goto(`${BASE}/fa/professionals`);
assert.equal(await anon.getByText(SURNAME).count(), 0);
await p.goto(`${BASE}/fa/admin/cases`);
await p.waitForURL(/forbidden/);
await a.goto(caseUrl);
assert.equal(await section(a, "تیم پرونده").getByText(PRO).count(), 0);
console.log("✓ suspension hides them from the directory, removes the case assignment and their case access");

await browser.close();
assert.deepEqual(serverErrors, [], `server errors: ${serverErrors.join(", ")}`);
console.log("All professional directory steps passed with no server errors.");
