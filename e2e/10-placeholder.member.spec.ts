import { test, expect } from "@playwright/test";

// Verifikasi semua halaman placeholder dapat diakses dan memiliki judul yang benar
const PLACEHOLDER_PAGES = [
  { url: "/leaderboard",    title: /leaderboard/i },
  { url: "/validasi",       title: /validasi/i },
  { url: "/panduan",        title: /panduan/i },
  { url: "/scorecard",      title: /scorecard/i },
  { url: "/performa",       title: /performa/i },
];

for (const p of PLACEHOLDER_PAGES) {
  test(`Placeholder: ${p.url} tampil dengan benar`, async ({ page }) => {
    await page.goto(p.url);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Judul halaman benar
    await expect(page).toHaveTitle(p.title);

    // Halaman punya konten (main ada dan terisi)
    await expect(page.locator("main")).toBeVisible({ timeout: 10000 });
    const mainText = await page.locator("main").textContent();
    expect(mainText?.trim().length).toBeGreaterThan(5);
  });
}

test("Semua placeholder tidak menampilkan error", async ({ page }) => {
  for (const p of PLACEHOLDER_PAGES) {
    await page.goto(p.url);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error/i);
  }
});
