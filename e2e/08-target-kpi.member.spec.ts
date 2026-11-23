import { test, expect } from "@playwright/test";

test.describe("Halaman Target KPI (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/target-kpi");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("judul halaman 'Target KPI'", async ({ page }) => {
    await expect(page).toHaveTitle(/target kpi/i);
  });

  test("konten KPI berhasil dimuat", async ({ page }) => {
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main [class*='card']").first()).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500", async ({ page }) => {
    const body = await page.locator("body").textContent();
    expect(body).not.toMatch(/internal server error|500/i);
  });
});
