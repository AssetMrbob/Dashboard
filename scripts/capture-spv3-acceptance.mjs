import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT_DIR = path.resolve("docs/redesign/previews/spv-v3");
const ARTIFACT_DIR = "/Users/bayuaji/.gemini/antigravity/brain/242c44cb-c5c8-4838-bda3-8e9b62014a02";
fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({ headless: true });
  const baseUrl = "http://localhost:3009/preview-dashboard/spv-v3";

  // 1. Desktop Light Mode
  console.log("1. Desktop light mode...");
  const pageDesktopLight = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pageDesktopLight.goto(baseUrl, { waitUntil: "networkidle" });
  await pageDesktopLight.waitForTimeout(1000);
  await pageDesktopLight.screenshot({ path: path.join(OUT_DIR, "desktop-light.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "desktop-light.png"), path.join(ARTIFACT_DIR, "desktop-light.png"));

  // 2. Desktop Dark Mode
  console.log("2. Desktop dark mode...");
  const pageDesktopDark = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pageDesktopDark.goto(`${baseUrl}?tema=gelap`, { waitUntil: "networkidle" });
  await pageDesktopDark.waitForTimeout(1000);
  await pageDesktopDark.screenshot({ path: path.join(OUT_DIR, "desktop-dark.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "desktop-dark.png"), path.join(ARTIFACT_DIR, "desktop-dark.png"));

  // 3. Mobile 390px Light Mode
  console.log("3. Mobile 390px light mode...");
  const pageMobileLight = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await pageMobileLight.goto(baseUrl, { waitUntil: "networkidle" });
  await pageMobileLight.waitForTimeout(1000);
  await pageMobileLight.screenshot({ path: path.join(OUT_DIR, "mobile-390-light.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "mobile-390-light.png"), path.join(ARTIFACT_DIR, "mobile-390-light.png"));

  // 4. Mobile 390px Dark Mode
  console.log("4. Mobile 390px dark mode...");
  const pageMobileDark = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await pageMobileDark.goto(`${baseUrl}?tema=gelap`, { waitUntil: "networkidle" });
  await pageMobileDark.waitForTimeout(1000);
  await pageMobileDark.screenshot({ path: path.join(OUT_DIR, "mobile-390-dark.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "mobile-390-dark.png"), path.join(ARTIFACT_DIR, "mobile-390-dark.png"));

  // 5. Mobile 360px
  console.log("5. Mobile 360px...");
  const pageMobile360 = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await pageMobile360.goto(baseUrl, { waitUntil: "networkidle" });
  await pageMobile360.waitForTimeout(1000);
  await pageMobile360.screenshot({ path: path.join(OUT_DIR, "mobile-360.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "mobile-360.png"), path.join(ARTIFACT_DIR, "mobile-360.png"));

  // 6. Insight analytical modal
  console.log("6. Insight analytical modal...");
  const pageInsight = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pageInsight.goto(baseUrl, { waitUntil: "networkidle" });
  await pageInsight.waitForTimeout(1000);
  // Click first insight card
  const insightBtn = pageInsight.locator('button:has-text("sering kosong")').first();
  await insightBtn.click();
  await pageInsight.waitForSelector('[role="dialog"]', { state: "visible" });
  await pageInsight.waitForTimeout(800);
  await pageInsight.screenshot({ path: path.join(OUT_DIR, "insight-modal.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "insight-modal.png"), path.join(ARTIFACT_DIR, "insight-modal.png"));

  // 7. Mobile bottom navigation (scrolled slightly to verify floating behavior)
  console.log("7. Mobile bottom navigation...");
  const pageBottomNav = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await pageBottomNav.goto(baseUrl, { waitUntil: "networkidle" });
  await pageBottomNav.waitForTimeout(1000);
  await pageBottomNav.mouse.wheel(0, 300);
  await pageBottomNav.waitForTimeout(500);
  await pageBottomNav.screenshot({ path: path.join(OUT_DIR, "mobile-bottom-nav.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "mobile-bottom-nav.png"), path.join(ARTIFACT_DIR, "mobile-bottom-nav.png"));

  // 8. Open Lainnya menu
  console.log("8. Open Lainnya menu...");
  const pageLainnya = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await pageLainnya.goto(baseUrl, { waitUntil: "networkidle" });
  await pageLainnya.waitForTimeout(1000);
  const lainnyaBtn = pageLainnya.locator('button[aria-label="Lainnya"]').first();
  await lainnyaBtn.click();
  await pageLainnya.waitForSelector('[role="dialog"]', { state: "visible" });
  await pageLainnya.waitForTimeout(800);
  await pageLainnya.screenshot({ path: path.join(OUT_DIR, "mobile-lainnya-menu.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "mobile-lainnya-menu.png"), path.join(ARTIFACT_DIR, "mobile-lainnya-menu.png"));

  // 9. Chart hover interaction
  console.log("9. Chart hover interaction...");
  const pageChart = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pageChart.goto(baseUrl, { waitUntil: "networkidle" });
  await pageChart.waitForTimeout(1200);
  // Hover over the area chart
  const areaChart = pageChart.locator('.recharts-responsive-container').first();
  const box = await areaChart.boundingBox();
  if (box) {
    await pageChart.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
    await pageChart.waitForTimeout(500);
  }
  await pageChart.screenshot({ path: path.join(OUT_DIR, "chart-hover.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "chart-hover.png"), path.join(ARTIFACT_DIR, "chart-hover.png"));

  // 10. Calendar report modal
  console.log("10. Calendar report modal...");
  const pageCal = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pageCal.goto(baseUrl, { waitUntil: "networkidle" });
  await pageCal.waitForTimeout(1000);
  // Click a calendar cell that has a report
  const calCell = pageCal.locator('button:has-text("16:")').first();
  if (await calCell.count() > 0) {
    await calCell.click();
  } else {
    // fallback click on first cell in calendar
    const anyCell = pageCal.locator('[role="gridcell"] button, button[aria-label*="Laporan"]').first();
    await anyCell.click();
  }
  await pageCal.waitForSelector('[role="dialog"]', { state: "visible" });
  await pageCal.waitForTimeout(800);
  await pageCal.screenshot({ path: path.join(OUT_DIR, "calendar-report-modal.png"), fullPage: false });
  fs.copyFileSync(path.join(OUT_DIR, "calendar-report-modal.png"), path.join(ARTIFACT_DIR, "calendar-report-modal.png"));

  await browser.close();
  console.log("All screenshots captured successfully!");
}

run().catch((err) => {
  console.error("Screenshot error:", err);
  process.exit(1);
});
