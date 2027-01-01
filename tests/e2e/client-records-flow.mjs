// End-to-end: a new client fills in their records, manages consents, downloads their data and asks for
// deletion; compliance carries the deletion out. Server needs DEV_MAIL_DIR and STAFF_MFA_REQUIRED=false,
// and a compliance user compliance@example.test. Uses clearly-labelled test data; dev/test database only.
// Usage: BASE_URL=http://localhost:3100 DEV_MAIL_DIR=/tmp/gi-mail COMPLIANCE_PW=... node tests/e2e/client-records-flow.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MAIL = process.env.DEV_MAIL_DIR ?? "/tmp/gi-mail";
const RUN = Date.now().toString(36);
const EMAIL = `records-${RUN}@example.test`;
const PW = "records test passphrase 2026";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const shot = (page, name) => page.screenshot({ path: `/tmp/e2e-${name}.png`, fullPage: true });
const serverErrors = [];
const newPage = async (w = 1280) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true })).newPage();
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
}
const section = (page, title) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

// 0. New client account
const c = await newPage();
await c.goto(`${BASE}/fa/register`);
await c.getByLabel("نام", { exact: true }).fill("آزمون");
await c.getByLabel("نام خانوادگی").fill("داده‌تست");
await c.getByLabel("ایمیل").fill(EMAIL);
await c.getByLabel("رمز عبور").fill(PW);
await c.locator('input[name="privacy"]').check();
await c.getByRole("button", { name: "ساخت حساب" }).click();
await c.locator("p[role=status]").waitFor();
await c.goto((await mailTo(EMAIL)).text.match(/https?:\/\/\S+/)[0]);
await c.getByRole("button", { name: "ایمیلم را تأیید کن" }).click();
await c.waitForURL(/verified=1/);
await signIn(c, EMAIL, PW);
await c.waitForURL(/\/fa\/account$/);
assert.ok(await c.getByText("با افزودن اطلاعاتتان شروع کنید").isVisible());
console.log("✓ new client account; dashboard invites them to add their details");

// 1. Records
await c.goto(`${BASE}/fa/account/records`);
{
  const s = section(c, "اطلاعات فردی");
  await s.getByLabel("تاریخ تولد").fill("1990-05-01");
  await s.getByLabel("کشور محل اقامت").selectOption("IR");
  await s.getByLabel("وضعیت تأهل").selectOption("married");
  await s.getByLabel("شغل").fill("مهندس نرم‌افزار");
  await s.getByRole("button", { name: "ذخیره" }).click();
  await s.locator("p[role=status]").waitFor();
}
{
  const s = section(c, "تابعیت‌ها و گذرنامه‌ها");
  await s.getByLabel("کشور").selectOption("IR");
  await s.getByLabel("شماره گذرنامه (اختیاری)").fill("T12345678");
  await s.getByLabel("تاریخ انقضای گذرنامه").fill("2030-01-01");
  await s.getByLabel("این تابعیت اصلی من است").check();
  await s.getByRole("button", { name: "افزودن" }).click();
  await s.getByText("678").waitFor();
  assert.equal(await c.getByText("T12345678").count(), 0, "full passport number never shown");
  assert.equal(await s.getByLabel("شماره گذرنامه (اختیاری)").inputValue(), "", "form cleared after adding");
}
{
  const s = section(c, "نشانی‌ها");
  await s.getByLabel("کشور").selectOption("IR");
  await s.getByLabel("نشانی", { exact: true }).fill("خیابان آزمایشی، پلاک ۱");
  await s.getByLabel("شهر").fill("تهران");
  await s.getByRole("button", { name: "افزودن" }).click();
  await s.getByText("خیابان آزمایشی").waitFor();
}
{
  const s = section(c, "اعضای خانواده");
  await s.getByLabel("نسبت").selectOption("child");
  await s.getByLabel("نام", { exact: true }).fill("کودک");
  await s.getByLabel("نام خانوادگی").fill("آزمایشی");
  await s.getByRole("button", { name: "افزودن" }).click();
  await s.getByText("کودک آزمایشی").waitFor();
  await shot(c, "rec-records");
  await s.locator("li").filter({ hasText: "کودک آزمایشی" }).getByRole("button", { name: "حذف" }).click();
  await s.getByText("کودک آزمایشی").waitFor({ state: "detached" });
  await c.reload();
  assert.equal(await section(c, "اعضای خانواده").getByText("کودک آزمایشی").count(), 0);
}
await c.goto(`${BASE}/fa/account`);
assert.match(await c.locator("main ul").filter({ hasText: "تابعیت‌ها" }).innerText(), /تابعیت‌ها\s*۱[\s\S]*نشانی‌ها\s*۱[\s\S]*اعضای خانواده\s*۰/);
console.log("✓ personal details, nationality (passport masked), address and family member saved; removal works; dashboard counts match");

// 2. Consents
await c.goto(`${BASE}/fa/account/privacy`);
{
  const row = c.locator("li").filter({ hasText: "اخبار و پیشنهادها" });
  await row.getByRole("button", { name: "اجازه می‌دهم" }).click();
  await row.getByRole("button", { name: "پس گرفتن" }).waitFor();
  await row.getByRole("button", { name: "پس گرفتن" }).click();
  await row.getByRole("button", { name: "اجازه می‌دهم" }).waitFor();
  console.log("✓ optional consent given and withdrawn");
}

// 3. Export
{
  const [dl] = await Promise.all([c.waitForEvent("download"), c.getByRole("button", { name: "دانلود (فایل JSON)" }).click()]);
  const data = JSON.parse(await readFile(await dl.path(), "utf8"));
  assert.equal(data.account.email, EMAIL);
  assert.equal(data.nationalities[0].passportNumber, "T12345678");
  assert.equal(data.consents.filter((x) => x.type === "marketing").length, 1);
  assert.doesNotMatch(JSON.stringify(data), /passwordHash|mfaSecret|argon2/);
  console.log("✓ data download contains the person's data and no secrets");
}

// 4. Erasure request
{
  await c.reload();
  await c.getByLabel("چه می‌خواهید؟").selectOption("erasure");
  await c.getByLabel("توضیحات").fill("لطفاً حساب آزمایشی را حذف کنید.");
  await c.getByRole("button", { name: "ارسال درخواست" }).click();
  await c.locator("p[role=status]").waitFor();
  await c.reload();
  assert.ok(await c.getByText("حذف حساب و اطلاعات من ·").first().isVisible());
  await shot(c, "rec-privacy");
  console.log("✓ deletion request filed and listed with its due date");
}

// 5. Compliance carries it out
{
  const s = await newPage();
  await signIn(s, "compliance@example.test", process.env.COMPLIANCE_PW);
  await s.waitForURL(/\/fa\/admin$/);
  await s.goto(`${BASE}/fa/admin/data-requests`);
  const card = s.locator("li").filter({ hasText: EMAIL });
  await card.getByRole("button", { name: "بررسی هویت" }).click();
  await s.waitForURL(/\?ok=1/);
  await shot(s, "rec-admin-queue");
  const card2 = s.locator("li").filter({ hasText: EMAIL });
  await card2.getByRole("button", { name: "حذف اطلاعات شخصی" }).click(); // refused by the browser: confirmation box not ticked
  assert.equal(new URL(s.url()).searchParams.get("ok"), "1");
  await s.goto(`${BASE}/fa/admin/data-requests`);
  const card3 = s.locator("li").filter({ hasText: EMAIL });
  await card3.getByLabel("هویت فرد را بررسی کرده‌ام").check();
  await Promise.all([s.waitForURL(/\?ok=1/), card3.getByRole("button", { name: "حذف اطلاعات شخصی" }).click()]);
  assert.equal(await s.locator("li").filter({ hasText: EMAIL }).count(), 0);
  console.log("✓ compliance checked identity and carried out the deletion");
}

// 6. The client is signed out and can no longer sign in
{
  await c.goto(`${BASE}/fa/account`);
  await c.waitForURL(/\/fa\/login$/);
  await signIn(c, EMAIL, PW);
  await c.locator("p[role=alert]").waitFor();
  console.log("✓ deleted account is signed out and cannot sign in");
}

await browser.close();
assert.deepEqual(serverErrors, [], "no server errors");
console.log("All client records E2E checks passed.");
