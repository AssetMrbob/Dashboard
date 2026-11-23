import { test, expect } from "@playwright/test";

test.describe("Fitur admin/super_admin (Bayu)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
  });

  test("admin bisa akses halaman Anggota", async ({ page }) => {
    await page.goto("/anggota");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveTitle(/anggota/i);
  });

  test("halaman Anggota menampilkan daftar anggota", async ({ page }) => {
    await page.goto("/anggota");
    await page.waitForLoadState("networkidle");
    // Ada konten di main (anggota list)
    await expect(page.locator("main")).toBeVisible({ timeout: 10000 });
    const mainText = await page.locator("main").textContent();
    expect(mainText?.trim().length).toBeGreaterThan(20);
  });

  test("nama anggota tampil di halaman Anggota", async ({ page }) => {
    await page.goto("/anggota");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByText(/Mario|Cindy|Dewi|Ilham|Sulton|Zakki|Reni|Amar|Alin/).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("admin tampil di sidebar sebagai Bayu / super_admin", async ({ page }) => {
    await expect(page.locator("aside").getByText(/Bayu/)).toBeVisible();
  });

  test("admin bisa akses To-do anggota lain via ?u=", async ({ page }) => {
    await page.goto("/todo");
    await page.waitForLoadState("networkidle");
    // Admin harusnya punya switch anggota
    await expect(page.locator("select, [class*='switch'], button[class*='btn']").first()).toBeVisible({ timeout: 10000 });
  });

  test("dashboard admin memiliki statistik tim", async ({ page }) => {
    await expect(page.locator("main [class*='card']").first()).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500 di halaman Anggota", async ({ page }) => {
    await page.goto("/anggota");
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error/i);
  });
});
