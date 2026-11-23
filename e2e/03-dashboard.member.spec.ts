import { test, expect } from "@playwright/test";

test.describe("Dashboard utama (member)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
  });

  test("halaman dashboard berhasil dimuat", async ({ page }) => {
    await expect(page).toHaveURL("/");
    await expect(page.locator("main")).toBeVisible();
  });

  test("greeting berdasarkan waktu tampil", async ({ page }) => {
    await expect(
      page.getByText(/selamat pagi|selamat siang|selamat sore|selamat malam/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test("nama user tampil di greeting", async ({ page }) => {
    // Greeting menampilkan nama user yang sedang login
    await expect(page.locator("main").getByText(/Mario|Cindy|Sulton|Zakki|Reni|Amar|Alin/).first()).toBeVisible({ timeout: 10000 });
  });

  test("kartu statistik atau konten utama tampil", async ({ page }) => {
    // Halaman dashboard harus memiliki konten yang nyata, bukan halaman kosong
    await expect(page.locator("main .card, main [class*='card']").first()).toBeVisible({ timeout: 10000 });
  });

  test("tidak ada error 500 di halaman", async ({ page }) => {
    const bodyText = await page.locator("body").textContent();
    expect(bodyText).not.toMatch(/internal server error|500/i);
  });
});
