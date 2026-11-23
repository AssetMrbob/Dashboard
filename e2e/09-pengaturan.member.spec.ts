import { test, expect } from "@playwright/test";

test.describe("Halaman Pengaturan (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/pengaturan");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'Pengaturan'", async ({ page }) => {
    await expect(page).toHaveTitle(/pengaturan/i);
  });

  test("form pengaturan profil tampil", async ({ page }) => {
    // Ada minimal satu input visible (bukan hidden file input)
    await expect(
      page.locator("input[type='password'], input[type='text'], input[type='email'], textarea").first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error/i);
  });
});
