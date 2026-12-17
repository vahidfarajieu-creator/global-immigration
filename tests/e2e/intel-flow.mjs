// End-to-end: editor builds a route version with sources and fees → compliance verifies sources and publishes
// → public route page shows content, fees with sources and the verification date; the editor cannot self-verify.
// Usage: BASE_URL=http://localhost:3100 EDITOR_PW=... COMPLIANCE_PW=... node tests/e2e/intel-flow.mjs
// Uses clearly-labelled TEST data only. Run against a dev/test database, never production.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ISO = process.env.E2E_ISO ?? "de";
const SLUG = `e2e-test-route-${Date.now().toString(36)}`;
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
const clean = async (page) => { if (new URL(page.url()).search) await page.goto(page.url().split("?")[0]); };
const submitForm = async (page, form, button) => {
  const before = page.url();
  await Promise.all([page.waitForURL((u) => u.href !== before && /[?&](ok|error)=/.test(u.search)), form.getByRole("button", { name: button }).click()]);
  const err = new URL(page.url()).searchParams.get("error");
  assert.equal(err, null, `action failed: ${err}`);
};

const editor = await login("editor@example.test", process.env.EDITOR_PW);
const compliance = await login("compliance@example.test", process.env.COMPLIANCE_PW);

// 1. Editor creates a route from the country page
await editor.goto(`${BASE}/fa/admin/countries/${ISO}`);
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.locator('input[name="officialName"]') });
  await form.locator('input[name="officialName"]').fill("مسیر آزمایشی (داده تست E2E)");
  await form.locator('input[name="slug"]').fill(SLUG);
  await Promise.all([editor.waitForURL(/\/admin\/routes\//), form.getByRole("button", { name: "ایجاد مسیر" }).click()]);
}
const routeUrl = editor.url().split("?")[0];
console.log("✓ editor created route with a v1 draft");

// 2. Content, source, requirement, fee
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.locator('textarea[name="section_overview"]') }).first();
  await form.locator('textarea[name="section_overview"]').fill("این یک **متن آزمایشی** است و اطلاعات واقعی مهاجرتی نیست.");
  await submitForm(editor, form, "ذخیره");
}
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.locator('input[name="publisher"]') });
  await form.locator('input[name="title"]').fill("E2E test source");
  await form.locator('input[name="url"]').fill("https://www.bamf.de/");
  await form.locator('input[name="publisher"]').fill("BAMF");
  await submitForm(editor, form, "افزودن منبع");
}
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.locator('input[name="desc_fa"]') });
  await form.locator('input[name="code"]').fill("e2e_requirement");
  await form.locator('input[name="desc_fa"]').fill("شرط آزمایشی");
  await submitForm(editor, form, "افزودن");
}
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.locator('input[name="amount"]') });
  await form.locator('input[name="label_fa"]').fill("هزینه آزمایشی");
  await form.locator('input[name="amount"]').fill("75");
  await form.locator('input[name="effectiveFrom"]').fill("2026-01-01");
  await submitForm(editor, form, "افزودن");
}
console.log("✓ editor added content, an official source, a requirement and a fee citing the source");

// 3. Public page does not exist before publication
{
  const page = await (await browser.newContext()).newPage();
  const res = await page.goto(`${BASE}/fa/countries/${ISO}/routes/${SLUG}`);
  assert.equal(res.status(), 404);
  console.log("✓ draft route is not public (404)");
}

// 4. Editor submits; editor cannot publish own work
{
  await clean(editor);
  const form = editor.locator("form").filter({ has: editor.getByRole("button", { name: "ارسال برای بازبینی" }) });
  await submitForm(editor, form, "ارسال برای بازبینی");
  await editor.goto(routeUrl);
  const publishBtn = editor.getByRole("button", { name: "تأیید و انتشار" });
  if (await publishBtn.count()) assert.ok(await publishBtn.isDisabled());
  console.log("✓ editor submitted; publishing own version is not possible");
}

// 5. Compliance: publishing with an unverified source is refused, then verify source and publish
await compliance.goto(routeUrl);
{
  await clean(compliance);
  const form = compliance.locator("form").filter({ has: compliance.locator('textarea[name="notes"]') });
  await Promise.all([compliance.waitForURL(/[?&](ok|error)=/), form.getByRole("button", { name: "تأیید و انتشار" }).click()]);
  assert.match(new URL(compliance.url()).searchParams.get("error") ?? "", /^(no_verified_source|unverified_sources)$/);
  console.log("✓ publishing refused while a source is unverified");
}
await compliance.goto(routeUrl);
{
  await clean(compliance);
  const form = compliance.locator("form").filter({ has: compliance.locator('input[name="decision"][value="verified"]') }).first();
  await submitForm(compliance, form, "تأیید");
  await clean(compliance);
  const pub = compliance.locator("form").filter({ has: compliance.locator('textarea[name="notes"]') });
  await pub.locator('textarea[name="notes"]').fill("Checked against the official site (E2E).");
  await submitForm(compliance, pub, "تأیید و انتشار");
  await shot(compliance, "intel-admin-published");
  console.log("✓ compliance verified the source and published");
}

// 6. Public page shows the published version with fee, source and date; linked from the country page
{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const res = await page.goto(`${BASE}/fa/countries/${ISO}/routes/${SLUG}`);
  assert.equal(res.status(), 200);
  const body = await page.locator("main").innerText();
  assert.match(body, /متن آزمایشی/);
  assert.match(body, /هزینه آزمایشی/);
  assert.match(body, /E2E test source/);
  assert.match(body, /نسخه ۱|نسخه 1/);
  assert.match(body, /اطلاع‌رسانی، نه مشاوره حقوقی/);
  await shot(page, "intel-public-route");
  await page.goto(`${BASE}/fa/countries/${ISO}`);
  assert.ok(await page.locator(`a[href$="/routes/${SLUG}"]`).count());
  console.log("✓ public route page shows content, fee, source, version and disclaimer; country page links to it");
}

// 7. Published version is frozen; editor can start v2
{
  await editor.goto(routeUrl);
  assert.equal(await editor.getByRole("button", { name: "ذخیره" }).count(), 0);
  console.log("✓ published version has no save button (frozen)");
}

await browser.close();
console.log("All intelligence E2E checks passed.");
