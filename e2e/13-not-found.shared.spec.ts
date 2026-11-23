import { test, expect } from "@playwright/test";

test.describe("Halaman 404 dan error", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("URL yang tidak ada menampilkan halaman 404", async ({ page }) => {
    const response = await page.goto("/halaman-yang-tidak-ada-sama-sekali");
    // Next.js mengembalikan 404
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/tidak ditemukan|not found/i)).toBeVisible();
  });

  test("halaman 404 punya link kembali ke dashboard", async ({ page }) => {
    await page.goto("/halaman-tidak-ada-xyz");
    await expect(page.locator("a[href='/']")).toBeVisible();
  });
});
