import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  testMatch: /(?:app|settings|v1\.1|money)\.spec\.ts/,
  testIgnore: "contrast.spec.ts",
  fullyParallel: false,
  workers: 3,
  use: {
    baseURL: "http://127.0.0.1:4173",
    locale: "es-CL",
    timezoneId: "America/Santiago",
  },
  webServer: {
    command: "npm run preview -- --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium-420",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        viewport: { width: 420, height: 912 },
      },
      testMatch: /v1\.1\.spec\.ts/,
    },
    {
      name: "webkit-420",
      use: { ...devices["iPhone 13"], viewport: { width: 420, height: 912 } },
      testMatch: /v1\.1\.spec\.ts/,
    },
    {
      name: "chromium-mobile",
      testIgnore: /v1\.1\.spec\.ts/,
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    {
      name: "webkit-mobile",
      testIgnore: /v1\.1\.spec\.ts/,
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "chromium-desktop",
      testIgnore: /v1\.1\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
