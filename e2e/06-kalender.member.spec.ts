import { test, expect } from "@playwright/test";

test.describe("Halaman Kalender (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/kalender");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'Kalender'", async ({ page }) => {
    await expect(page).toHaveTitle(/kalender/i);
  });

  test("grid kalender atau strip tanggal tampil", async ({ page }) => {
    // Cari elemen kalender: bisa grid, tabel, atau strip harian
    const cal = page.locator("[class*='calendar'], [class*='kalender'], [class*='day-strip'], table").first();
    await expect(cal).toBeVisible({ timeout: 10000 });
  });

  test("ada konten berbasis tanggal", async ({ page }) => {
    // Kalender harus menampilkan angka tanggal atau nama hari
    await expect(
      page.getByText(/senin|selasa|rabu|kamis|jumat|sabtu|minggu|mon|tue|wed|thu|fri|sat|sun/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error|500/i);
  });
});
