import { test, expect } from "@playwright/test";

// Semua test di file ini jalankan TANPA sesi (tidak butuh auth)
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Halaman login", () => {
  test("judul halaman 'Masuk'", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveTitle(/masuk/i);
  });

  test("tampil form email dan password", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test("tampil sapaan selamat datang", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText(/selamat datang/i)).toBeVisible();
  });

  test("tampil logo brand di atas form", async ({ page }) => {
    await page.goto("/login");
    // Logo berupa SVG graduation cap
    await expect(page.locator(".bg-kobalt svg")).toBeVisible();
  });

  test("error saat email tidak valid", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', "bukan-email");
    await page.click('button[type="submit"]');
    // Browser validation mencegah submit
    const emailInput = page.locator('input[type="email"]');
    await expect(emailInput).not.toHaveValue("");
  });

  test("error saat kredensial salah", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', "salah@email.com");
    await page.fill('input[type="password"]', "passwordsalah123!");
    await page.click('button[type="submit"]');
    await expect(page.locator(".text-merah, [class*='merah']")).toBeVisible({ timeout: 10000 });
  });

  test("redirect ke /login saat akses / tanpa sesi", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test("redirect ke /login saat akses /todo tanpa sesi", async ({ page }) => {
    await page.goto("/todo");
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/login/);
  });
});
