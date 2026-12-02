import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.PREVIEW_BASE_URL ?? "http://localhost:3000";
const output = "docs/redesign/previews/phase08b";
await mkdir(output, { recursive: true });

const routes = [
  { name: "spv", path: "/preview-dashboard/spv-v3" },
  { name: "leader-sosmed", path: "/preview-dashboard/leader-v3?mode=fixture&tim=sosmed" },
  { name: "leader-marketing", path: "/preview-dashboard/leader-v3?mode=fixture&tim=marketing" },
  { name: "staff", path: "/preview-dashboard/staff-v3?mode=fixture&u=m-a" },
  { name: "todo", path: "/preview-dashboard/todo-v3-fixture" },
];
const widths = [1280, 1440, 1920, 360, 390, 430];
const browser = await chromium.launch({ headless: true });
const errors = [];
let checks = 0;

function url(path, theme) {
  return `${base}${path}${path.includes("?") ? "&" : "?"}tema=${theme === "dark" ? "gelap" : "terang"}`;
}

function luminance(rgb) {
  const channels = rgb.match(/\d+/g).slice(0, 3).map((value) => Number(value) / 255);
  return channels.reduce((sum, channel, index) => {
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

try {
  for (const route of routes) {
    for (const width of widths) {
      for (const theme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        page.on("pageerror", (error) => errors.push(`${route.name}/${width}/${theme}: ${error.message}`));
        page.on("console", (message) => {
          if (message.type() === "error" && /hydration|client component|server component/i.test(message.text())) {
            errors.push(`${route.name}/${width}/${theme}: ${message.text()}`);
          }
        });
        const response = await page.goto(url(route.path, theme), { waitUntil: "networkidle" });
        assert.equal(response?.status(), 200, `${route.name} HTTP ${response?.status()}`);
        assert.equal(await page.locator("h1").first().isVisible(), true);
        assert.equal(await page.locator("body").innerText().then((text) => text.includes("Application error")), false);

        const geometry = await page.evaluate(() => {
          const root = document.querySelector("[data-spv3]");
          const style = getComputedStyle(root);
          return {
            brand: style.getPropertyValue("--s3-brand").trim().toLowerCase(),
            action: style.getPropertyValue("--s3-action").trim().toLowerCase(),
            chart: style.getPropertyValue("--s3-chart").trim().toLowerCase(),
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        assert.equal(geometry.brand, "#13c4e9");
        assert.equal(geometry.action, "#13c4e9");
        assert.equal(geometry.chart, "#13c4e9");
        assert.ok(geometry.overflow <= 1, `${route.name}/${width}: overflow ${geometry.overflow}`);

        const rail = page.locator('nav[aria-label="Menu utama"]');
        if (width >= 768) {
          const box = await rail.boundingBox();
          const main = await page.locator(".s3-shell-layout > main").first().boundingBox();
          assert.ok(box && main, `${route.name}: rail or main absent`);
          assert.ok(Math.abs(box.x - 24) <= 1 && Math.abs(box.y - 24) <= 1, `${route.name}: rail position`);
          assert.ok(Math.abs(box.width - 62) <= 1 && Math.abs(box.height - 852) <= 1, `${route.name}: rail size`);
          assert.ok(main.x - box.x - box.width >= 23.5, `${route.name}: gap ${main.x - box.x - box.width}`);
          assert.equal(await rail.locator('button[aria-current="page"]').count(), 1);
          const active = rail.locator('button[aria-current="page"]');
          const colors = await active.evaluate((element) => {
            const style = getComputedStyle(element);
            return { background: style.backgroundColor, foreground: style.color };
          });
          assert.equal(colors.background, "rgb(19, 196, 233)");
          assert.ok(contrast(colors.background, colors.foreground) >= 4.5, `${route.name}: active contrast`);
          await page.evaluate(() => scrollTo(0, 500));
          assert.ok(Math.abs((await rail.boundingBox()).y - 24) <= 1, `${route.name}: rail not fixed`);
          await page.evaluate(() => scrollTo(0, 0));
        } else {
          assert.equal(await rail.isVisible(), false);
          assert.equal(await page.getByRole("navigation", { name: "Navigasi bawah mobile" }).isVisible(), true);
        }

        const screenshotName =
          width === 1440 && theme === "light" ? `${route.name}-desktop-light.png` :
          width === 1440 && theme === "dark" && route.name === "spv" ? "spv-desktop-dark.png" :
          width === 390 && theme === "light" && route.name === "spv" ? "mobile-light.png" :
          width === 390 && theme === "dark" && route.name === "staff" ? "mobile-dark.png" : null;
        if (screenshotName) {
          await page.waitForTimeout(4000);
          await page.screenshot({ path: `${output}/${screenshotName}`, fullPage: width >= 768 });
          if (route.name === "leader-sosmed" && width === 1440) {
            await page.screenshot({ path: `${output}/sidebar-header-closeup.png`, clip: { x: 0, y: 0, width: 900, height: 320 } });
          }
        }
        checks++;
        await page.close();
      }
    }
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (error) => errors.push(`interaction: ${error.message}`));
  await page.goto(`${base}/preview-dashboard/leader-v3?mode=fixture&tim=sosmed`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Leader Marketing" }).click();
  await page.waitForURL(/tim=marketing/);
  await page.goto(`${base}/preview-dashboard/staff-v3?mode=fixture&u=m-a`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Editor (m-b)" }).click();
  await page.waitForURL(/u=m-b/);
  if (process.env.VERIFY_DEV_CATALOG === "1") {
    await page.goto(`${base}/dev/design-system`, { waitUntil: "networkidle" });
    assert.match(await page.locator("body").innerText(), /#13c4e9/i);
  }
  await page.goto(`${base}/preview-dashboard/todo-v3`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/login/);
  await page.goto(`${base}/preview-dashboard/spv-live`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/login/);
  await page.close();

  assert.deepEqual(errors, []);
  console.log(`PASS ${checks} viewport/theme checks, fixture switching, and protected route guards`);
} finally {
  await browser.close();
}
