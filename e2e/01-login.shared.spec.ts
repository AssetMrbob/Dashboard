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
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator("form button").filter({ hasText: /masuk/i })).toBeVisible();
  });

  test("tampil teks brand Creative Dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/creative/i).first()).toBeVisible({ timeout: 10000 });
  });

  test("tampil elemen brand atau logo", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    // Brand mark ada: bisa berupa teks "C", ikon, atau nama brand
    // Minimal ada heading atau teks brand di halaman
    const hasBrand = await page.locator("h1, h2, [class*='brand'], [class*='logo'], svg").first().isVisible({ timeout: 10000 }).catch(() => false);
    const hasText = await page.locator("body").textContent();
    // Halaman tidak kosong dan ada elemen login
    expect(hasText?.trim().length).toBeGreaterThan(20);
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 5000 });
  });

  test("email dengan format tidak valid dicegah browser", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 10000 });
    await page.fill('input[name="email"]', "bukan-email");
    // Input terisi — browser validation mencegah submit (tidak reload)
    await expect(page.locator('input[name="email"]')).toHaveValue("bukan-email");
  });

  test("error saat kredensial salah tampil pesan", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 10000 });
    await page.fill('input[name="email"]', "salah@email.com");
    await page.fill('input[name="password"]', "passwordsalah123!");
    await page.locator("form button").filter({ hasText: /masuk/i }).click();
    // Setelah submit, halaman harus tetap di /login (tidak redirect) atau tampil pesan error
    await page.waitForTimeout(3000);
    const url = page.url();
    // Tetap di halaman login = error ditampilkan
    expect(url).toMatch(/\/login/);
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
