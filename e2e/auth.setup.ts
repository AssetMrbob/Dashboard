import { test as setup, expect } from "@playwright/test";
import path from "path";

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || "adityamario285@gmail.com";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "bayuuuajisantoso@gmail.com";
const PASSWORD = process.env.E2E_PASSWORD || "";

if (!PASSWORD) {
  throw new Error("E2E_PASSWORD wajib diisi. Tambahkan ke .env.test.local:\nE2E_PASSWORD=<QUICK_LOGIN_PASSWORD dari Vercel>");
}

async function loginAs(email: string, password: string, page: import("@playwright/test").Page) {
  await page.goto("/login");
  await expect(page.locator("h1, [class*='font-bold']").filter({ hasText: /masuk|dashboard|welcome|selamat/i }).first()).toBeVisible({ timeout: 10000 });

  // Jika ada quick login (preview), gunakan form email
  const details = page.locator("details");
  if (await details.isVisible()) {
    await details.click();
    await page.waitForTimeout(300);
  }

  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });
}

setup("authenticate as member", async ({ page }) => {
  await loginAs(MEMBER_EMAIL, PASSWORD, page);
  await page.context().storageState({ path: path.join("e2e/.auth/member.json") });
});

setup("authenticate as admin", async ({ page }) => {
  await loginAs(ADMIN_EMAIL, PASSWORD, page);
  await page.context().storageState({ path: path.join("e2e/.auth/admin.json") });
});
