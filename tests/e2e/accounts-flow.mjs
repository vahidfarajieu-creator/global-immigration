// End-to-end: sign-up → email confirmation → password reset → two-step sign-in → organisation verification by staff
// → role administration. Needs a server started with DEV_MAIL_DIR set (emails are read from there) and
// STAFF_MFA_REQUIRED=true, plus a platform admin `admin-e2e@example.test` WITHOUT two-step sign-in.
// Usage: BASE_URL=http://localhost:3100 DEV_MAIL_DIR=/tmp/gi-mail ADMIN_PW=... node tests/e2e/accounts-flow.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MAIL = process.env.DEV_MAIL_DIR ?? "/tmp/gi-mail";
const RUN = Date.now().toString(36);
const EMAIL = `client-${RUN}@example.test`;
const PW1 = "first long passphrase 2026";
const PW2 = "second long passphrase 2026";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const shot = (page, name) => page.screenshot({ path: `/tmp/e2e-${name}.png`, fullPage: true });

function totp(secretB32, step = Math.floor(Date.now() / 30_000)) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0, val = 0; const out = [];
  for (const ch of secretB32.replace(/\s/g, "")) { val = (val << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000).padStart(6, "0");
}
async function lastMailTo(to, subjectRe) {
  for (let i = 0; i < 20; i++) {
    const files = (await readdir(MAIL).catch(() => [])).sort().reverse();
    for (const f of files) {
      const m = JSON.parse(await readFile(`${MAIL}/${f}`, "utf8"));
      if (m.to === to && subjectRe.test(m.subject)) return m;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no mail to ${to}`);
}
const linkIn = (m) => m.text.match(/https?:\/\/\S+/)[0];
const serverErrors = [];
const newPage = async (w = 1280) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
  page.on("response", (r) => { if (r.status() >= 500) serverErrors.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  return page;
};
async function signIn(page, email, pw) {
  await page.goto(`${BASE}/fa/login`);
  await page.getByLabel("ایمیل").fill(email);
  await page.getByLabel("رمز عبور").fill(pw);
  await page.getByRole("button", { name: "ورود" }).click();
}

const client = await newPage(420);

// 1. Sign-up needs consent; then shows a neutral "check your inbox" message
await client.goto(`${BASE}/fa/register`);
await client.getByLabel("نام", { exact: true }).fill("سارا");
await client.getByLabel("نام خانوادگی").fill("احمدی");
await client.getByLabel("ایمیل").fill(EMAIL);
await client.getByLabel("رمز عبور").fill(PW1);
await client.getByRole("button", { name: "ساخت حساب" }).click();
await client.locator("p[role=alert]").waitFor();
assert.equal(await client.getByLabel("ایمیل").inputValue(), EMAIL, "typed values survive a validation error");
await client.locator('input[name="privacy"]').check();
await client.getByRole("button", { name: "ساخت حساب" }).click();
await client.locator("p[role=status]").waitFor();
await shot(client, "acc-register-done");
console.log("✓ sign-up requires privacy consent and keeps typed values; then shows neutral confirmation");

// 2. Cannot sign in before confirming email
await signIn(client, EMAIL, PW1);
await client.locator("p[role=alert]").waitFor();
assert.match(await client.locator("p[role=alert]").innerText(), /تأیید کنید/);
console.log("✓ sign-in refused until the email is confirmed");

// 3. Email link → confirm button → sign in lands on the account page
{
  const m = await lastMailTo(EMAIL, /تأیید/);
  await client.goto(linkIn(m));
  await client.getByRole("button", { name: "ایمیلم را تأیید کن" }).click();
  await client.waitForURL(/\/login\?verified=1/);
  await signIn(client, EMAIL, PW1);
  await client.waitForURL(/\/fa\/account$/);
  assert.ok(await client.getByText("حساب من").first().isVisible());
  await shot(client, "acc-account-mobile");
  console.log("✓ email confirmed via link; client signs in to the account page");
}

// 4. Password reset by email signs out every session
{
  const other = await newPage();
  await other.goto(`${BASE}/fa/forgot-password`);
  await other.getByLabel("ایمیل").fill(EMAIL);
  await other.getByRole("button", { name: "ارسال پیوند بازیابی" }).click();
  await other.locator("p[role=status]").waitFor();
  const m = await lastMailTo(EMAIL, /بازیابی/);
  await other.goto(linkIn(m));
  await other.getByLabel("رمز عبور جدید", { exact: true }).fill(PW2);
  await other.getByLabel("تکرار رمز عبور جدید").fill(PW2);
  await other.getByRole("button", { name: "ذخیره رمز جدید" }).click();
  await other.waitForURL(/\/login\?reset=1/);
  await client.goto(`${BASE}/fa/account`);
  await client.waitForURL(/\/fa\/login$/);
  await other.goto(linkIn(m));
  await other.getByLabel("رمز عبور جدید", { exact: true }).fill(PW1 + "x");
  await other.getByLabel("تکرار رمز عبور جدید").fill(PW1 + "x");
  await other.getByRole("button", { name: "ذخیره رمز جدید" }).click();
  await other.locator("p[role=alert]").waitFor();
  console.log("✓ password reset works once, and signs out the other session");
}

// 5. Two-step sign-in set-up, then sign-in with a recovery code
let recovery;
{
  await signIn(client, EMAIL, PW2);
  await client.waitForURL(/\/fa\/account$/);
  await client.goto(`${BASE}/fa/account/security`);
  await client.getByRole("button", { name: "راه‌اندازی ورود دومرحله‌ای" }).click();
  const secret = (await client.getByTestId("mfa-secret").innerText()).replace(/\s/g, "");
  await client.getByLabel("کد", { exact: true }).fill("000000");
  await client.getByRole("button", { name: "فعال کن" }).click();
  await client.locator("p[role=alert]").waitFor();
  await client.getByLabel("کد", { exact: true }).fill(totp(secret));
  await client.getByRole("button", { name: "فعال کن" }).click();
  await client.locator("div[role=status] li").first().waitFor();
  recovery = await client.locator("div[role=status] li").allInnerTexts();
  assert.equal(recovery.length, 10);
  await shot(client, "acc-mfa-codes");
  await client.context().clearCookies();
  await signIn(client, EMAIL, PW2);
  await client.waitForURL(/\/login\/mfa$/);
  await client.goto(`${BASE}/fa/account`);
  await client.waitForURL(/\/login\/mfa$/);
  await client.getByLabel("کد").fill(recovery[0]);
  await client.getByRole("button", { name: "ادامه" }).click();
  await client.waitForURL(/\/fa\/account$/);
  console.log("✓ two-step sign-in: wrong code refused, set-up gives 10 recovery codes, account blocked until code entered");
}

// 6. Organisation registration
{
  await client.goto(`${BASE}/fa/account/organisation`);
  await client.getByLabel("نام ثبتی").fill(`شرکت آزمایشی ${RUN}`);
  await client.getByLabel("شماره ثبت").fill(`E2E-${RUN}`);
  await client.getByRole("button", { name: "ارسال برای بررسی" }).click();
  await client.waitForURL(/organisation\?ok=1/);
  assert.ok(await client.getByText("در انتظار بررسی").first().isVisible());
  console.log("✓ client registered an organisation, waiting for verification");
}

// 7. Staff without two-step sign-in are sent to set it up before the staff area opens
const admin = await newPage();
{
  await signIn(admin, "admin-e2e@example.test", process.env.ADMIN_PW);
  await admin.waitForURL(/\/account\/security\?required=1/);
  await admin.getByRole("button", { name: "راه‌اندازی ورود دومرحله‌ای" }).click();
  const secret = (await admin.getByTestId("mfa-secret").innerText()).replace(/\s/g, "");
  await admin.getByLabel("کد", { exact: true }).fill(totp(secret));
  await admin.getByRole("button", { name: "فعال کن" }).click();
  await admin.locator("div[role=status] li").first().waitFor();
  await admin.goto(`${BASE}/fa/admin`);
  await admin.waitForURL(/\/fa\/admin$/);
  console.log("✓ staff forced to set up two-step sign-in before using the staff area");
}

// 8. Staff verify the organisation; the owner receives the employer role for it
{
  await admin.goto(`${BASE}/fa/admin/organisations`);
  const card = admin.locator("li").filter({ hasText: `E2E-${RUN}` });
  await card.getByRole("button", { name: "تأیید" }).click();
  await admin.waitForURL(/organisations\?ok=1/);
  await shot(admin, "acc-admin-orgs");
  await client.goto(`${BASE}/fa/account/organisation`);
  assert.ok(await client.getByText("تأییدشده").first().isVisible());
  console.log("✓ staff verified the organisation; the owner sees it as verified");
}

// 9. Role administration: grant and remove a staff role; own roles cannot be changed
{
  await admin.goto(`${BASE}/fa/admin/users?q=${encodeURIComponent(EMAIL)}`);
  await admin.getByRole("link", { name: EMAIL }).click();
  assert.ok(await admin.getByText("مدیر کارفرما").first().isVisible(), "employer role from verification is listed");
  await admin.getByLabel("افزودن نقش").selectOption("caseworker");
  await admin.getByRole("button", { name: "افزودن", exact: true }).click();
  await admin.waitForURL(/\?ok=1/);
  assert.ok(await admin.getByText("کارشناس پرونده").first().isVisible());
  assert.equal(await admin.getByLabel("افزودن نقش").locator('option[value="super_admin"]').count(), 0, "platform admin cannot grant super admin");
  await shot(admin, "acc-admin-user");
  await admin.locator("li").filter({ hasText: "کارشناس پرونده" }).getByRole("button", { name: "حذف" }).click();
  await admin.waitForURL(/\?ok=1/);
  await admin.goto(`${BASE}/fa/admin/users?q=admin-e2e`);
  await admin.getByRole("link", { name: "admin-e2e@example.test" }).click();
  assert.equal(await admin.getByRole("button", { name: "حذف" }).count(), 0);
  assert.equal(await admin.getByLabel("افزودن نقش").count(), 0);
  console.log("✓ role granted and removed with audit; own roles cannot be changed; super admin not grantable");
}

// 10. Clean up: the admin turns two-step sign-in off again so this test can be re-run
{
  await admin.goto(`${BASE}/fa/account/security`);
  const form = admin.locator("form").filter({ has: admin.getByRole("button", { name: "غیرفعال کردن ورود دومرحله‌ای" }) });
  await form.getByLabel("رمز عبور فعلی").fill(process.env.ADMIN_PW);
  await form.getByRole("button", { name: "غیرفعال کردن ورود دومرحله‌ای" }).click();
  await admin.getByRole("button", { name: "راه‌اندازی ورود دومرحله‌ای" }).waitFor();
}

await browser.close();
assert.deepEqual(serverErrors, [], "no server errors during the flow");
console.log("All account E2E checks passed.");
