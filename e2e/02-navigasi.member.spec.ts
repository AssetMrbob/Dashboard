import { test, expect } from "@playwright/test";

test.describe("Navigasi sidebar (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
  });

  test("sidebar tampil di desktop", async ({ page }) => {
    await expect(page.locator("aside")).toBeVisible();
  });

  test("brand menampilkan ikon GraduationCap", async ({ page }) => {
    await expect(page.locator("aside svg").first()).toBeVisible();
  });

  test("brand menampilkan teks Creative dan Mr. Bob", async ({ page }) => {
    await expect(page.locator("aside").getByText("Creative")).toBeVisible();
    await expect(page.locator("aside").getByText(/Mr\. Bob/)).toBeVisible();
  });

  test("nama user tampil di sidebar", async ({ page }) => {
    await expect(page.locator("aside").getByText(/Mario|Cindy|Sulton|Zakki|Reni|Amar|Alin/).first()).toBeVisible();
  });

  test("navigasi ke To-do", async ({ page }) => {
    await page.locator("aside a[href='/todo']").click();
    await expect(page).toHaveURL("/todo");
  });

  test("navigasi ke Laporan", async ({ page }) => {
    await page.locator("aside a[href='/laporan']").click();
    await expect(page).toHaveURL("/laporan");
  });

  test("navigasi ke Kalender", async ({ page }) => {
    await page.locator("aside a[href='/kalender']").click();
    await expect(page).toHaveURL("/kalender");
  });

  test("navigasi ke Target Mingguan", async ({ page }) => {
    await page.locator("aside a[href='/target-mingguan']").click();
    await expect(page).toHaveURL("/target-mingguan");
  });

  test("navigasi ke Target KPI", async ({ page }) => {
    await page.locator("aside a[href='/target-kpi']").click();
    await expect(page).toHaveURL("/target-kpi");
  });

  test("grup 'Segera hadir' bisa dibuka", async ({ page }) => {
    const btn = page.locator("nav button").filter({ hasText: /segera hadir/i });
    if (await btn.isVisible()) {
      await btn.click();
      await expect(btn).toHaveAttribute("aria-expanded", "true");
    }
  });

  test("tombol hamburger menu tampil di mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('button[aria-label="Buka menu"]')).toBeVisible();
  });

  test("mobile: menu bisa dibuka dan ditutup", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator('button[aria-label="Buka menu"]').click();
    await expect(page.locator('button[aria-label="Tutup menu"]')).toBeVisible();
    await page.locator('button[aria-label="Tutup menu"]').click();
    await expect(page.locator('button[aria-label="Tutup menu"]')).not.toBeVisible();
  });
});
