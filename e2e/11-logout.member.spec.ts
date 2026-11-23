import { test, expect, chromium } from "@playwright/test";
import path from "path";

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || "adityamario285@gmail.com";
const PASSWORD = process.env.E2E_PASSWORD || "";
const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

// Gunakan isolated browser context agar logout tidak merusak session member.json
test.describe("Logout (member)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logout dari sidebar berhasil dan redirect ke /login", async ({ page }) => {
    // Login manual dalam test ini saja (tidak pakai member.json)
    await page.goto(`${BASE_URL}/login`);
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
    await page.fill('input[type="email"]', MEMBER_EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.locator("form button").filter({ hasText: /masuk/i }).click();
    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20000 });

    // Pastikan sudah masuk
    await expect(page).not.toHaveURL(/\/login/);

    // Klik tombol Keluar di sidebar (button punya title="Keluar", bukan teks visible)
    const logoutBtn = page.locator('aside [title="Keluar"], aside [aria-label="Keluar"]');
    await expect(logoutBtn).toBeVisible({ timeout: 10000 });
    await logoutBtn.click();
    await page.waitForURL(/\/login/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test("setelah logout, /todo redirect ke /login", async ({ page }) => {
    // Login manual
    await page.goto(`${BASE_URL}/login`);
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
    await page.fill('input[type="email"]', MEMBER_EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.locator("form button").filter({ hasText: /masuk/i }).click();
    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20000 });

    // Logout
    const logoutBtn = page.locator('aside [title="Keluar"], aside [aria-label="Keluar"]');
    await expect(logoutBtn).toBeVisible({ timeout: 10000 });
    await logoutBtn.click();
    await page.waitForURL(/\/login/, { timeout: 15000 });

    // Akses /todo setelah logout harus redirect ke /login
    await page.goto(`${BASE_URL}/todo`);
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/login/);
  });
});
