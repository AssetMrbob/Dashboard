import { test, expect } from "@playwright/test";

test.describe("Logout (member)", () => {
  test("logout dari sidebar berhasil dan redirect ke /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });

    // Klik tombol Keluar di sidebar
    await page.locator('aside button[title="Keluar"], aside form[action="/auth/logout"] button').click();
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test("setelah logout, /todo redirect ke /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });

    await page.locator('aside button[title="Keluar"], aside form[action="/auth/logout"] button').click();
    await page.waitForURL(/\/login/, { timeout: 10000 });

    await page.goto("/todo");
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/login/);
  });
});
