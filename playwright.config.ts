import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL || "https://creative-dashboard-plum-seven.vercel.app";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 1,
  workers: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-report" }]],
  use: {
    baseURL: BASE_URL,
    headless: true,
    launchOptions: { executablePath: "/opt/pw-browsers/chromium" },
    screenshot: "only-on-failure",
    video: "off",
    trace: "off",
  },
  projects: [
    { name: "setup", testMatch: "**/auth.setup.ts" },
    {
      name: "member",
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/member.json",
        launchOptions: { executablePath: "/opt/pw-browsers/chromium" },
      },
      testMatch: "**/*.member.spec.ts",
    },
    {
      name: "admin",
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/admin.json",
        launchOptions: { executablePath: "/opt/pw-browsers/chromium" },
      },
      testMatch: "**/*.admin.spec.ts",
    },
    {
      name: "shared",
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/member.json",
        launchOptions: { executablePath: "/opt/pw-browsers/chromium" },
      },
      testMatch: "**/*.shared.spec.ts",
    },
  ],
});
