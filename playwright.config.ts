import { defineConfig } from "@playwright/test";

const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920];
const browsers = ["chromium", "firefox", "webkit"] as const;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: [["list"], ["html", { open: "never" }]],

  use: {
    baseURL: "http://127.0.0.1:3011",
    locale: "it-CH",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },

  projects: browsers.flatMap((browserName) =>
    widths.map((width) => ({
      name: `${browserName}-${width}`,
      use: {
        browserName,
        viewport: { width, height: 900 },
      },
    })),
  ),

  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3011",
    url: "http://127.0.0.1:3011",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
