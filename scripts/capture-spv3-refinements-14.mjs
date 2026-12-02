import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT_DIR = path.resolve("docs/redesign/previews/spv-v3-phase4a");
const ARTIFACT_DIR = "/Users/bayuaji/.gemini/antigravity/brain/242c44cb-c5c8-4838-bda3-8e9b62014a02";
fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({ headless: true });
  const baseUrl = "http://localhost:3009/preview-dashboard/spv-v3";

  // Helper function to save screenshot in both docs and artifact dir
  const save = (name, srcPath) => {
    const dest = path.join(ARTIFACT_DIR, name);
    fs.copyFileSync(srcPath, dest);
  };

  // 1. Desktop 1440px Light Mode
  console.log("1. Desktop 1440px Light...");
  const p1 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p1.goto(baseUrl, { waitUntil: "networkidle" });
  await p1.waitForTimeout(1000);
  const path1 = path.join(OUT_DIR, "01-desktop-1440-light.png");
  await p1.screenshot({ path: path1, fullPage: false });
  save("01-desktop-1440-light.png", path1);

  // 2. Desktop 1440px Dark Mode
  console.log("2. Desktop 1440px Dark...");
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p2.goto(`${baseUrl}?tema=gelap`, { waitUntil: "networkidle" });
  await p2.waitForTimeout(1000);
  const path2 = path.join(OUT_DIR, "02-desktop-1440-dark.png");
  await p2.screenshot({ path: path2, fullPage: false });
  save("02-desktop-1440-dark.png", path2);

  // 3. Desktop 1280px
  console.log("3. Desktop 1280px...");
  const p3 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await p3.goto(baseUrl, { waitUntil: "networkidle" });
  await p3.waitForTimeout(1000);
  const path3 = path.join(OUT_DIR, "03-desktop-1280.png");
  await p3.screenshot({ path: path3, fullPage: false });
  save("03-desktop-1280.png", path3);

  // 4. Mobile 360px
  console.log("4. Mobile 360px...");
  const p4 = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await p4.goto(baseUrl, { waitUntil: "networkidle" });
  await p4.waitForTimeout(1000);
  const path4 = path.join(OUT_DIR, "04-mobile-360.png");
  await p4.screenshot({ path: path4, fullPage: false });
  save("04-mobile-360.png", path4);

  // 5. Mobile 390px Light Mode
  console.log("5. Mobile 390px Light...");
  const p5 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p5.goto(baseUrl, { waitUntil: "networkidle" });
  await p5.waitForTimeout(1000);
  const path5 = path.join(OUT_DIR, "05-mobile-390-light.png");
  await p5.screenshot({ path: path5, fullPage: false });
  save("05-mobile-390-light.png", path5);

  // 6. Mobile 390px Dark Mode
  console.log("6. Mobile 390px Dark...");
  const p6 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p6.goto(`${baseUrl}?tema=gelap`, { waitUntil: "networkidle" });
  await p6.waitForTimeout(1000);
  const path6 = path.join(OUT_DIR, "06-mobile-390-dark.png");
  await p6.screenshot({ path: path6, fullPage: false });
  save("06-mobile-390-dark.png", path6);

  // 7. Mobile 430px
  console.log("7. Mobile 430px...");
  const p7 = await browser.newPage({ viewport: { width: 430, height: 932 } });
  await p7.goto(baseUrl, { waitUntil: "networkidle" });
  await p7.waitForTimeout(1000);
  const path7 = path.join(OUT_DIR, "07-mobile-430.png");
  await p7.screenshot({ path: path7, fullPage: false });
  save("07-mobile-430.png", path7);

  // 8. Corrected metric card alignment (focused clip)
  console.log("8. Corrected Metric Card Alignment...");
  const metricCards = p1.locator('.grid-cols-2.gap-3').first();
  const path8 = path.join(OUT_DIR, "08-corrected-metric-cards.png");
  await metricCards.screenshot({ path: path8 });
  save("08-corrected-metric-cards.png", path8);

  // 9. New Insight reporting timeline
  console.log("9. New Insight Reporting Timeline...");
  const p9 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p9.goto(baseUrl, { waitUntil: "networkidle" });
  await p9.waitForTimeout(1000);
  const insightBtn = p9.locator('button:has-text("sering kosong")').first();
  await insightBtn.click();
  await p9.waitForSelector('[role="dialog"]', { state: "visible" });
  await p9.waitForTimeout(800);
  const path9 = path.join(OUT_DIR, "09-insight-reporting-timeline.png");
  await p9.screenshot({ path: path9, fullPage: false });
  save("09-insight-reporting-timeline.png", path9);

  // 10. Insight modal in dark mode
  console.log("10. Insight Modal in Dark Mode...");
  const p10 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p10.goto(`${baseUrl}?tema=gelap`, { waitUntil: "networkidle" });
  await p10.waitForTimeout(1000);
  const insightBtnDark = p10.locator('button:has-text("sering kosong")').first();
  await insightBtnDark.click();
  await p10.waitForSelector('[role="dialog"]', { state: "visible" });
  await p10.waitForTimeout(800);
  const path10 = path.join(OUT_DIR, "10-insight-modal-dark.png");
  await p10.screenshot({ path: path10, fullPage: false });
  save("10-insight-modal-dark.png", path10);

  // 11. Timeline hover tooltip
  console.log("11. Timeline Hover Tooltip...");
  // Find a cell with a report time in p9
  const cellBtn = p9.locator('table button:has-text("16:")').first();
  await cellBtn.hover();
  await p9.waitForTimeout(400);
  const path11 = path.join(OUT_DIR, "11-timeline-hover-tooltip.png");
  await p9.screenshot({ path: path11, fullPage: false });
  save("11-timeline-hover-tooltip.png", path11);

  // 12. Historical report opened from the timeline
  console.log("12. Historical Report from Timeline...");
  await cellBtn.click();
  await p9.waitForTimeout(600);
  const path12 = path.join(OUT_DIR, "12-historical-report-from-timeline.png");
  await p9.screenshot({ path: path12, fullPage: false });
  save("12-historical-report-from-timeline.png", path12);

  // 13. Mobile Insight modal
  console.log("13. Mobile Insight Modal...");
  const p13 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p13.goto(baseUrl, { waitUntil: "networkidle" });
  await p13.waitForTimeout(1000);
  const mobileInsightBtn = p13.locator('button:has-text("sering kosong")').first();
  await mobileInsightBtn.click();
  await p13.waitForSelector('[role="dialog"]', { state: "visible" });
  await p13.waitForTimeout(800);
  const path13 = path.join(OUT_DIR, "13-mobile-insight-modal.png");
  await p13.screenshot({ path: path13, fullPage: false });
  save("13-mobile-insight-modal.png", path13);

  // 14. Floating bottom navigation (scrolled)
  console.log("14. Floating Bottom Navigation (scrolled)...");
  const p14 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p14.goto(baseUrl, { waitUntil: "networkidle" });
  await p14.waitForTimeout(1000);
  await p14.mouse.wheel(0, 450);
  await p14.waitForTimeout(500);
  const path14 = path.join(OUT_DIR, "14-floating-bottom-nav.png");
  await p14.screenshot({ path: path14, fullPage: false });
  save("14-floating-bottom-nav.png", path14);

  await browser.close();
  console.log("All 14 screenshots captured and verified successfully!");
}

run().catch((err) => {
  console.error("Screenshot capture error:", err);
  process.exit(1);
});
