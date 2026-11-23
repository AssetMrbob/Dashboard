import { test, expect } from "@playwright/test";

test.describe("Halaman Target Mingguan (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/target-mingguan");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'Target Mingguan'", async ({ page }) => {
    await expect(page).toHaveTitle(/target mingguan/i);
  });

  test("konten halaman target mingguan berhasil dimuat", async ({ page }) => {
    // Pastikan ada konten utama yang terrender di main
    await expect(page.locator("main")).toBeVisible({ timeout: 10000 });
    // Ada setidaknya satu elemen children yang visible di main
    await expect(page.locator("main > *").first()).toBeVisible({ timeout: 10000 });
  });

  test("teks minggu atau tanggal tampil di halaman", async ({ page }) => {
    // Cari teks terkait minggu/tanggal dalam berbagai format
    const hasWeekText = await page.getByText(/minggu|week|senin|selasa|rabu|kamis|jumat|sabtu|minggu/i).first().isVisible().catch(() => false);
    const hasMonthText = await page.getByText(/januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember/i).first().isVisible().catch(() => false);
    const hasDateText = await page.locator("main").getByText(/\d{4}|\d{1,2}\/\d{1,2}/).first().isVisible().catch(() => false);
    expect(hasWeekText || hasMonthText || hasDateText).toBeTruthy();
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error/i);
  });
});
