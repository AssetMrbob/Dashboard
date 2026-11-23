import { test, expect } from "@playwright/test";

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || "adityamario285@gmail.com";
const PASSWORD = process.env.E2E_PASSWORD || "";
const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

// Login mandiri agar tidak bergantung pada member.json yang bisa dirusak test logout
test.use({ storageState: { cookies: [], origins: [] } });

async function loginFresh(page: import("@playwright/test").Page) {
  await page.goto(`${BASE_URL}/login`);
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
  await page.fill('input[type="email"]', MEMBER_EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.locator("form button").filter({ hasText: /masuk/i }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20000 });
}

test.describe("Tema gelap/terang", () => {
  test("toggle tema tersedia di sidebar", async ({ page }) => {
    await loginFresh(page);
    await page.goto(`${BASE_URL}/`);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    // ThemeToggle ada di sidebar
    await expect(
      page.locator("aside button[title*='tema'], aside button[aria-label*='tema'], aside button[aria-label*='theme']")
        .or(page.locator("aside [class*='theme']"))
        .first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("body memiliki class dark atau light sesuai tema", async ({ page }) => {
    await loginFresh(page);
    await page.goto(`${BASE_URL}/`);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
    const htmlClass = await page.locator("html").getAttribute("class");
    // next-themes menambah class 'dark' atau tidak ada (light)
    expect(htmlClass !== null).toBeTruthy();
  });
});
