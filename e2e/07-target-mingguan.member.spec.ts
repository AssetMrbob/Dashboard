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

  test("board atau kartu proyek tampil", async ({ page }) => {
    await expect(page.locator("main [class*='card'], main [class*='board']").first()).toBeVisible({ timeout: 10000 });
  });

  test("nama bulan atau minggu tampil", async ({ page }) => {
    await expect(
      page.getByText(/januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|minggu/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error|500/i);
  });
});
