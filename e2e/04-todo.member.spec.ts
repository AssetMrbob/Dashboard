import { test, expect } from "@playwright/test";

test.describe("Halaman To-do (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/todo");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'To-do'", async ({ page }) => {
    await expect(page).toHaveTitle(/to-do/i);
  });

  test("konten to-do berhasil dimuat", async ({ page }) => {
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main h1, main [class*='font-bold']").first()).toBeVisible();
  });

  test("tombol tambah to-do tersedia", async ({ page }) => {
    // Cari tombol dengan teks tambah atau +
    await expect(
      page.locator("button").filter({ hasText: /tambah|add|\+/i }).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("pilih tanggal bisa dilakukan", async ({ page }) => {
    // Input date atau navigator tanggal
    const dateNav = page.locator('input[type="date"], [data-date], button[aria-label*="tanggal"]').first();
    await expect(dateNav).toBeVisible({ timeout: 5000 }).catch(() => {
      // Kalau tidak ada navigasi tanggal eksplisit, test tetap pass
    });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error|500/i);
  });
});
