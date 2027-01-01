// End-to-end: editor drafts → compliance publishes → public page shows it; contact form → admin inbox.
// Usage: BASE_URL=http://localhost:3100 EDITOR_PW=... COMPLIANCE_PW=... ADMIN_EMAIL=... ADMIN_PW=... node tests/e2e/cms-flow.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const shot = (page, name) => page.screenshot({ path: `/tmp/e2e-${name}.png`, fullPage: true });

async function login(email, pw) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/fa/login`);
  await page.getByLabel("ایمیل").fill(email);
  await page.getByLabel("رمز عبور").fill(pw);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.waitForURL(/\/fa\/admin$/);
  return page;
}

// 0. Wrong password is refused with a generic error
{
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}/fa/login`);
  await page.getByLabel("ایمیل").fill("editor@example.test");
  await page.getByLabel("رمز عبور").fill("wrong-password-123");
  await page.getByRole("button", { name: "ورود" }).click();
  await page.locator("p[role=alert]").waitFor();
  assert.match(await page.locator("p[role=alert]").innerText(), /نادرست/);
  console.log("✓ wrong password refused");
}

// 1. Public about page before publication shows the honest notice
{
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}/fa/about`);
  assert.ok(await page.getByText("این صفحه در حال آماده‌سازی است").isVisible());
  console.log("✓ unpublished page shows 'being prepared'");
}

// 2. Editor creates and drafts the About page, sends for review, cannot publish
const editor = await login("editor@example.test", process.env.EDITOR_PW);
await editor.goto(`${BASE}/fa/admin/content/new`);
await editor.locator('select[name="type"]').selectOption("page");
await editor.getByLabel("نشانی (slug)").fill("about");
await editor.getByRole("button", { name: "ایجاد" }).click();
await editor.waitForURL(/admin\/content\/[0-9a-f-]{36}/);
const articleUrl = editor.url();
await editor.getByLabel("عنوان", { exact: true }).fill("دربارهٔ ما (آزمایشی)");
await editor.getByLabel("خلاصه").fill("متن آزمایشی برای بررسی گردش کار سامانهٔ مدیریت محتوا.");
await editor.locator('textarea[name="body"]').fill("## رویکرد ما\n\nاین **متن آزمایشی** است.\n\n- مورد یک\n- مورد دو");
await editor.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" }).click();
await editor.getByRole("button", { name: "ارسال برای بررسی" }).waitFor();
await editor.getByRole("button", { name: "ارسال برای بررسی" }).click();
await editor.getByText("در انتظار بررسی").first().waitFor();
assert.equal(await editor.getByRole("button", { name: "انتشار" }).count(), 0, "editor must not see publish");
await shot(editor, "editor");
console.log("✓ editor drafted and submitted; no publish button");

// 3. Compliance publishes
const comp = await login("compliance@example.test", process.env.COMPLIANCE_PW);
await shot(comp, "dashboard");
await comp.goto(`${BASE}/fa/admin`);
await comp.locator('a[href="/fa/admin/content"]').first().click();
await comp.getByRole("link", { name: "about", exact: true }).click();
await comp.waitForURL(articleUrl);
assert.equal(await comp.getByRole("button", { name: "ذخیرهٔ پیش‌نویس" }).count(), 0, "a reviewer reads and decides, but does not rewrite");
await comp.getByRole("button", { name: "انتشار" }).click();
await comp.getByText("منتشرشده").first().waitFor();
console.log("✓ compliance published");

// 4. Public page shows it
{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.goto(`${BASE}/fa/about`);
  await page.getByRole("heading", { name: "دربارهٔ ما (آزمایشی)" }).waitFor();
  assert.ok(await page.getByRole("heading", { name: "رویکرد ما" }).isVisible());
  await shot(page, "about");
  console.log("✓ published page is public");

  // 5. Contact form
  await page.goto(`${BASE}/fa/contact`);
  await page.getByLabel("نام و نام خانوادگی").fill("کاربر آزمایشی");
  await page.getByLabel("ایمیل").fill("synthetic.user@example.test");
  await page.locator('select[name="destinationCountry"]').selectOption("CA");
  await page.locator('textarea[name="message"]').fill("این یک پیام آزمایشی برای بررسی فرم تماس است.");
  await page.getByRole("button", { name: "ارسال پیام" }).click();
  await page.getByText("لطفاً با سیاست حفظ حریم خصوصی موافقت کنید.").waitFor();
  console.log("✓ contact form requires privacy consent");
  await page.locator('input[name="consentPrivacy"]').check();
  await page.getByRole("button", { name: "ارسال پیام" }).click();
  await page.getByRole("status").waitFor();
  console.log("✓ contact form submitted");
}

// 6. Enquiry visible to admin
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PW);
await admin.goto(`${BASE}/fa/admin/enquiries`);
await admin.getByText("synthetic.user@example.test").first().waitFor();
await shot(admin, "enquiries");
console.log("✓ enquiry visible in admin");

// 7. Editor cannot open enquiries
await editor.goto(`${BASE}/fa/admin/enquiries`);
await editor.waitForURL(/forbidden/);
console.log("✓ editor blocked from enquiries");

// 8. Signed-out visitor is redirected from admin
{
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}/fa/admin/content`);
  await page.waitForURL(/\/fa\/login/);
  console.log("✓ anonymous redirected to login");
}

// screenshots of public pages
for (const [name, path, w] of [["home-fa", "/fa", 1280], ["home-en", "/en", 1280], ["country-fa", "/fa/countries/ca", 1280], ["contact-mobile", "/fa/contact", 390], ["home-mobile", "/fa", 390]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
  await page.goto(`${BASE}${path}`);
  await page.waitForTimeout(800);
  await shot(page, name);
}
await browser.close();
console.log("E2E passed");
