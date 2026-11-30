import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT_DIR = path.resolve("docs/redesign/previews/role-based");
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

const targets = [
  // 1. Leader Dashboard (Sosmed & Marketing, Desktop & Mobile, Light & Dark)
  {
    name: "leader-sosmed-desktop-1440-light",
    url: "http://localhost:3000/preview-dashboard/leader-v3?tim=sosmed",
    width: 1440,
    height: 1080,
  },
  {
    name: "leader-sosmed-desktop-1280-light",
    url: "http://localhost:3000/preview-dashboard/leader-v3?tim=sosmed",
    width: 1280,
    height: 960,
  },
  {
    name: "leader-sosmed-desktop-1440-dark",
    url: "http://localhost:3000/preview-dashboard/leader-v3?tim=sosmed&tema=gelap",
    width: 1440,
    height: 1080,
  },
  {
    name: "leader-marketing-desktop-1440-light",
    url: "http://localhost:3000/preview-dashboard/leader-v3?tim=marketing",
    width: 1440,
    height: 1080,
  },
  {
    name: "leader-sosmed-mobile-390-light",
    url: "http://localhost:3000/preview-dashboard/leader-v3?tim=sosmed",
    width: 390,
    height: 844,
  },

  // 2. Staff Dashboard (Creator & Designer, Desktop & Mobile, Light & Dark)
  {
    name: "staff-creator-desktop-1440-light",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-a",
    width: 1440,
    height: 1080,
  },
  {
    name: "staff-creator-desktop-1280-light",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-a",
    width: 1280,
    height: 960,
  },
  {
    name: "staff-creator-desktop-1440-dark",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-a&tema=gelap",
    width: 1440,
    height: 1080,
  },
  {
    name: "staff-designer-desktop-1440-light",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-c",
    width: 1440,
    height: 1080,
  },
  {
    name: "staff-creator-mobile-390-light",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-a",
    width: 390,
    height: 844,
  },
  {
    name: "staff-creator-mobile-430-light",
    url: "http://localhost:3000/preview-dashboard/staff-v3?u=m-a",
    width: 430,
    height: 932,
  },
];

async function run() {
  const browser = await chromium.launch();
  console.log("Mulai pengambilan screenshot...");

  for (const t of targets) {
    const page = await browser.newPage({
      viewport: { width: t.width, height: t.height },
    });

    console.log(`Mengambil: ${t.name} (${t.width}x${t.height}) -> ${t.url}`);
    await page.goto(t.url, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000); // Tunggu render animasi

    const filePath = path.join(OUT_DIR, `${t.name}.png`);
    await page.screenshot({ path: filePath, fullPage: true });
    console.log(`✓ Tersimpan: ${filePath}`);
    await page.close();
  }

  await browser.close();
  console.log("Semua screenshot berhasil diambil!");
}

run().catch((err) => {
  console.error("Gagal mengambil screenshot:", err);
  process.exit(1);
});
