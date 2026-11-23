import { test, expect } from "@playwright/test";

test.describe("Halaman Laporan (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/laporan");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'Laporan'", async ({ page }) => {
    await expect(page).toHaveTitle(/laporan/i);
  });

  test("konten laporan berhasil dimuat", async ({ page }) => {
    await expect(page.locator("main")).toBeVisible();
  });

  test("form laporan atau tabel riwayat tersedia", async ({ page }) => {
    const form = page.locator("form, table, [class*='card']").first();
    await expect(form).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error|500/i);
  });
});
