import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.PREVIEW_BASE_URL ?? "http://localhost:3000";
const screenshots = "docs/redesign/previews/phase08a";
await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
const results = [];

try {
  for (const route of ["spv-v3", "leader-v3", "staff-v3"]) {
    for (const width of [1440, 1280, 360, 390, 430]) {
      for (const theme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        page.on("pageerror", (error) => errors.push(`${route}/${width}/${theme}: ${error.message}`));
        const query = `mode=fixture&tema=${theme === "dark" ? "gelap" : "terang"}`;
        const response = await page.goto(`${base}/preview-dashboard/${route}?${query}`, { waitUntil: "networkidle" });
        assert.equal(response?.status(), 200, `${route} HTTP ${response?.status()}`);
        assert.equal(await page.locator("[data-spv3]").first().getAttribute("data-spv3"), theme);
        assert.equal(await page.locator("h1").first().isVisible(), true);
        assert.equal(await page.locator("body").innerText().then((s) => /WIB\s+\d{2}:\d{2}\s+WIB|\d{2}:\d{2}\s+WIB\s+WIB/.test(s)), false);
        const rail = page.getByRole("navigation", { name: "Menu utama" });
        if (width >= 768) {
          const box = await rail.boundingBox();
          assert.ok(box, `${route} rail absent`);
          assert.ok(Math.abs(box.y - 16) <= 1, `${route} rail top ${box.y}`);
          assert.ok(Math.abs(box.height - 868) <= 1, `${route} rail height ${box.height}`);
          assert.equal(await rail.locator('button[aria-current="page"]').count(), 1);
          const main = await page.locator("main").first().boundingBox();
          assert.ok(main.x >= box.x + box.width, `${route} content overlaps rail`);
        } else {
          assert.equal(await rail.isVisible(), false);
          assert.equal(await page.getByRole("navigation", { name: /navigasi bawah/i }).isVisible(), true);
        }
        if (width === 1440 || width === 390) {
          await page.waitForTimeout(3000);
          await page.screenshot({ path: `${screenshots}/${route}-${width}-${theme}.png`, fullPage: width >= 768 });
        }
        results.push(`${route} ${width} ${theme}`);
        await page.close();
      }
    }
  }

  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(`switch: ${error.message}`));
  await page.goto(`${base}/preview-dashboard/staff-v3?mode=fixture&u=m-a`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Editor (m-b)" }).click();
  await page.waitForURL(/u=m-b/);
  assert.match(await page.locator("body").innerText(), /Editor \(m-b\)/);
  await page.goto(`${base}/preview-dashboard/leader-v3?mode=fixture&tim=sosmed`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Leader Marketing" }).click();
  await page.waitForURL(/tim=marketing/);
  assert.match(await page.locator("h1").innerText(), /Marketing/);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole("navigation", { name: "Navigasi bawah mobile" }).getByRole("button", { name: "To-do" }).click();
  await page.waitForURL(/\/login/);
  await page.goto(`${base}/preview-dashboard/spv-v3?tema=gelap`, { waitUntil: "networkidle" });
  assert.equal(await page.locator("h1").first().isVisible(), true);
  await page.goto(`${base}/preview-dashboard/todo-v3`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/login/);
  await page.goto(`${base}/preview-dashboard/spv-live`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/login/);
  await page.close();

  assert.deepEqual(errors, []);
  console.log(`PASS ${results.length} viewport/theme checks, fixture switches, mobile navigation, SPV render, To-do/SPV-live auth guards`);
} finally {
  await browser.close();
}
