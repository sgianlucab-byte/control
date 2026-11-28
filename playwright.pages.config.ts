import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "pages.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4175",
    locale: "es-CL",
    timezoneId: "America/Santiago",
  },
  webServer: {
    command: "node scripts/pages-test-server.mjs",
    url: "http://127.0.0.1:4175" + (process.env.TEST_PAGES_PATH || "/control/"),
    reuseExistingServer: false,
  },
  projects: [
    {
      name: "chromium-pages",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        viewport: { width: 420, height: 912 },
      },
    },
    {
      name: "webkit-pages",
      use: { ...devices["iPhone 13"], viewport: { width: 420, height: 912 } },
    },
  ],
});
