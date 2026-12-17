// End-to-end: staff open a case for a new client and assign a caseworker; the caseworker requests a passport and
// writes notes; the client uploads, the caseworker rejects with a reason, the client replaces the file and it is
// accepted. Needs a dev server with LOCAL_STORAGE_DIR, DEV_SKIP_VIRUS_SCAN=true, DEV_MAIL_DIR, STAFF_MFA_REQUIRED=false,
// a platform admin and a caseworker account. Uses clearly-labelled test data; dev/test database only.
// Usage: BASE_URL=http://localhost:3100 ADMIN_EMAIL=... ADMIN_PW=... CW_EMAIL=... CW_PW=... node tests/e2e/cases-documents-flow.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readdir, readFile, writeFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MAIL = process.env.DEV_MAIL_DIR ?? "/tmp/gi-mail";
const RUN = Date.now().toString(36);
const EMAIL = `case-client-${RUN}@example.test`;
const PW = "case client passphrase 2026";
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
  await page.waitForURL(/\/fa\/(account|admin)/);
}
const section = (page, title) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const pdf1 = "/tmp/e2e-passport-v1.pdf";
const png2 = "/tmp/e2e-passport-v2.png";
await writeFile(pdf1, Buffer.concat([Buffer.from("%PDF-1.4\n% test file, not a real passport\n"), Buffer.alloc(2000, 32)]));
await writeFile(png2, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(500, 1)]));
await writeFile("/tmp/e2e-fake.pdf", "<html><script>alert(1)</script></html>");

// 0. New client account
const c = await newPage();
await c.goto(`${BASE}/fa/register`);
await c.getByLabel("نام", { exact: true }).fill("آزمون");
await c.getByLabel("نام خانوادگی").fill("پرونده‌تست");
await c.getByLabel("ایمیل").fill(EMAIL);
await c.getByLabel("رمز عبور").fill(PW);
await c.locator('input[name="privacy"]').check();
await c.getByRole("button", { name: "ساخت حساب" }).click();
await c.locator("p[role=status]").waitFor();
await c.goto((await mailTo(EMAIL)).text.match(/https?:\/\/\S+/)[0]);
await c.getByRole("button", { name: "ایمیلم را تأیید کن" }).click();
await c.waitForURL(/verified=1/);
await signIn(c, EMAIL, PW);
await c.goto(`${BASE}/fa/account/cases`);
assert.ok(await c.getByText("هنوز پرونده‌ای ندارید").isVisible());
console.log("✓ new client has no cases yet");

// 1. Admin opens a case and assigns the caseworker
const a = await newPage();
await signIn(a, process.env.ADMIN_EMAIL, process.env.ADMIN_PW);
await a.goto(`${BASE}/fa/admin/cases`);
{
  const s = section(a, "تشکیل پرونده");
  await s.getByLabel("ایمیل مشتری").fill("nobody-" + RUN + "@example.test");
  await s.getByLabel("کشور مقصد").selectOption("CA");
  await s.getByRole("button", { name: "تشکیل پرونده" }).click();
  await a.getByText("حسابی با این ایمیل وجود ندارد").waitFor();
}
{
  const s = section(a, "تشکیل پرونده");
  await s.getByLabel("ایمیل مشتری").fill(EMAIL);
  await s.getByLabel("کشور مقصد").selectOption("CA");
  await s.getByLabel("اولویت").selectOption("high");
  await Promise.all([a.waitForURL(/\/admin\/cases\/[0-9a-f-]{36}\?ok=1/), s.getByRole("button", { name: "تشکیل پرونده" }).click()]);
}
const caseUrl = a.url().split("?")[0];
const reference = (await a.locator("h1 bdi").textContent()).trim();
assert.match(reference, /^GI-\d{4}-[A-Z2-9]{6}$/);
{
  const s = section(a, "تیم پرونده");
  await s.getByLabel("سپردن به").selectOption({ label: process.env.CW_EMAIL });
  await Promise.all([a.waitForURL(/ok=1/), s.getByRole("button", { name: "سپردن" }).click()]);
  await shot(a, "assign"); assert.ok(a.url().includes("ok=1"), a.url()); assert.ok(await section(a, "تیم پرونده").getByText(process.env.CW_EMAIL).isVisible());
}
console.log(`✓ admin opened ${reference} (unknown email refused) and assigned the caseworker`);

// 2. Caseworker works the case
const w = await newPage();
await signIn(w, process.env.CW_EMAIL, process.env.CW_PW);
await w.goto(`${BASE}/fa/admin/cases`);
await w.getByRole("link", { name: reference }).click();
await w.waitForURL(caseUrl);
const go = async (s, btn) => { await Promise.all([w.waitForURL(/ok=1|error=/), s.getByRole("button", { name: btn, exact: true }).click()]); assert.ok(w.url().includes("ok=1"), `${btn}: ${w.url()}`); await w.goto(caseUrl); };
{
  const s = section(w, "مرحله");
  await s.getByLabel("انتقال به").selectOption("onboarding");
  await go(s, "تغییر مرحله");
}
{
  const s = section(w, "مرحله");
  await s.getByLabel("انتقال به").selectOption("document_collection");
  await go(s, "تغییر مرحله");
}
{
  const s = section(w, "مدارک این پرونده");
  await s.getByLabel("نوع مدرک").selectOption("passport");
  await s.getByLabel("توضیح برای مشتری").fill("صفحه مشخصات و همه صفحات مهرخورده");
  await go(s, "درخواست مدرک");
}
{
  const s = section(w, "گام‌های بعدی");
  await s.getByLabel("عنوان کار").fill("بارگذاری گذرنامه");
  await s.getByLabel("این کار به مشتری نمایش داده شود").check();
  await go(s, "افزودن کار");
  const s2 = section(w, "گام‌های بعدی");
  await s2.getByLabel("عنوان کار").fill("بررسی داخلی تمکن مالی");
  await go(s2, "افزودن کار");
}
{
  const s = section(w, "یادداشت‌ها");
  await s.getByLabel("یادداشت").fill("یادداشت داخلی: سابقه سفر بررسی شود");
  await go(s, "افزودن یادداشت");
  const s2 = section(w, "یادداشت‌ها");
  await s2.getByLabel("یادداشت").fill("سلام، لطفاً گذرنامه خود را بارگذاری کنید.");
  await s2.getByLabel("پیام به مشتری").check();
  await go(s2, "افزودن یادداشت");
}
assert.ok(await section(w, "مرحله").getByText("جمع‌آوری مدارک").first().isVisible());
await shot(w, "case-staff");
console.log("✓ caseworker moved the stage, requested a passport, added tasks and notes");

// 3. Client sees only what is meant for them and uploads
await c.goto(`${BASE}/fa/account/cases`);
assert.ok(await c.getByText("۱ مدرک درخواست شده").isVisible());
await c.getByRole("link", { name: new RegExp(reference) }).click();
await c.waitForURL(new RegExp(`/account/cases/${reference}`));
assert.ok(await c.getByText("سلام، لطفاً گذرنامه خود را بارگذاری کنید.").isVisible());
assert.equal(await c.getByText("یادداشت داخلی").count(), 0, "internal note must not be shown");
assert.equal(await c.getByText("بررسی داخلی تمکن مالی").count(), 0, "internal task must not be shown");
assert.ok(await c.getByText("بارگذاری گذرنامه").isVisible());
{
  const s = section(c, "مدارکی که از شما نیاز داریم");
  await s.locator('input[type=file]').setInputFiles("/tmp/e2e-fake.pdf");
  await s.getByRole("button", { name: "بارگذاری" }).click();
  await s.getByText("فقط فایل‌های PDF، JPG و PNG پذیرفته می‌شوند").waitFor();
  await s.locator('input[type=file]').setInputFiles(pdf1);
  await s.getByRole("button", { name: "بارگذاری" }).click();
  // The request is fulfilled, so the page refreshes without it.
  await c.getByText("در حال حاضر چیزی از شما لازم نیست").waitFor();
}
await shot(c, "case-client");
console.log("✓ client sees the visible task and message only; a disguised HTML file is refused; the PDF is uploaded");

// 4. Caseworker downloads, rejects with a reason
await w.goto(caseUrl);
{
  const s = section(w, "مدارک این پرونده");
  const [dl] = await Promise.all([w.waitForEvent("download"), s.getByRole("link", { name: "دریافت" }).first().click()]);
  const got = await readFile(await dl.path());
  assert.equal(got.toString("latin1", 0, 8), "%PDF-1.4");
  await s.getByLabel("توضیح (برای رد کردن لازم است)").fill("تصویر صفحه مشخصات خوانا نیست");
  await go(s, "رد");
}
console.log("✓ caseworker downloaded the decrypted file and rejected it with a reason");

// 5. Client replaces it; caseworker accepts; it is then locked
await c.goto(`${BASE}/fa/account/cases/${reference}`);
assert.ok(await c.getByText("تصویر صفحه مشخصات خوانا نیست").first().isVisible());
{
  const s = section(c, "مدارکی که از شما نیاز داریم");
  await s.locator('input[type=file]').setInputFiles(png2);
  await s.getByRole("button", { name: "بارگذاری" }).click();
  await c.getByText("در حال حاضر چیزی از شما لازم نیست").waitFor();
}
await w.goto(caseUrl);
await shot(w, "v2"); assert.ok(await section(w, "مدارک این پرونده").getByText("نسخه ۲").isVisible());
await go(section(w, "مدارک این پرونده"), "پذیرش");
await c.goto(`${BASE}/fa/account/documents`);
assert.ok(await c.getByText("پذیرفته شد").isVisible());
assert.equal(await c.getByRole("button", { name: "حذف" }).count(), 0, "accepted documents cannot be removed");
await shot(c, "documents-client");
console.log("✓ client replaced the file (version 2), caseworker accepted it, and it can no longer be removed");

// 6. Access checks on the download address
const docHref = await c.getByRole("link", { name: "دریافت" }).first().getAttribute("href");
const anon = await newPage();
assert.equal((await anon.request.get(`${BASE}${docHref}`)).status(), 401);
const other = await newPage();
await signIn(other, process.env.ADMIN_EMAIL, process.env.ADMIN_PW); // platform staff may see it
assert.equal((await other.request.get(`${BASE}${docHref}`)).status(), 200);
const res = await c.request.get(`${BASE}/fa/files/00000000-0000-4000-8000-000000000000`);
assert.equal(res.status(), 404);
const ok = await c.request.get(`${BASE}${docHref}`);
assert.equal(ok.headers()["content-disposition"].startsWith("attachment"), true);
assert.match(ok.headers()["content-security-policy"], /sandbox/);
console.log("✓ downloads: signed-out 401, unknown 404, always as attachment in a sandbox");

// 7. English and mobile render
await c.setViewportSize({ width: 390, height: 844 });
await c.goto(`${BASE}/en/account/cases/${reference}`);
assert.ok(await c.getByText("Documents we need from you").isVisible());
await shot(c, "case-client-mobile-en");
console.log("✓ English and mobile layouts render");

await browser.close();
assert.deepEqual(serverErrors, [], `server errors: ${serverErrors.join(", ")}`);
console.log("All case and document steps passed with no server errors.");
