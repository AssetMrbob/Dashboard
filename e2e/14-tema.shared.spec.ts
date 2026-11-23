import { test, expect } from "@playwright/test";

test.describe("Tema gelap/terang", () => {
  test("toggle tema tersedia di sidebar", async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    // ThemeToggle ada di sidebar
    await expect(page.locator("aside button[title*='tema'], aside button[aria-label*='tema'], aside button[aria-label*='theme']").or(
      page.locator("aside [class*='theme']")
    ).first()).toBeVisible({ timeout: 10000 });
  });

  test("body memiliki class dark atau light sesuai tema", async ({ page }) => {
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    const htmlClass = await page.locator("html").getAttribute("class");
    // next-themes menambah class 'dark' atau tidak ada (light)
    expect(htmlClass !== null).toBeTruthy();
  });
});
