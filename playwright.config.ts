import { defineConfig } from "@playwright/test";

const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920];
const browsers = ["chromium", "firefox", "webkit"] as const;

// Review-state scenarios run against a separate dev server whose Supabase URL
// points at a local mock (tests/e2e/support/mock-supabase-server.mjs): the
// review query runs on the Next.js server, out of page.route's reach, and
// NEXT_PUBLIC_* values are inlined into the production build.
const REVIEWS_SPEC = /reviews-states\.spec\.ts$/;
const reviewsWidths = [320, 768, 1440];
const MOCK_SUPABASE_PORT = 54329;
const REVIEWS_APP_PORT = 3012;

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

  projects: [
    ...browsers.flatMap((browserName) =>
      widths.map((width) => ({
        name: `${browserName}-${width}`,
        testIgnore: REVIEWS_SPEC,
        use: {
          browserName,
          viewport: { width, height: 900 },
        },
      })),
    ),
    ...browsers.flatMap((browserName) =>
      reviewsWidths.map((width) => ({
        name: `reviews-${browserName}-${width}`,
        testMatch: REVIEWS_SPEC,
        use: {
          browserName,
          viewport: { width, height: 900 },
          baseURL: `http://127.0.0.1:${REVIEWS_APP_PORT}`,
        },
      })),
    ),
  ],

  webServer: [
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3011",
      url: "http://127.0.0.1:3011",
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: "node tests/e2e/support/mock-supabase-server.mjs",
      url: `http://127.0.0.1:${MOCK_SUPABASE_PORT}/__mock/health`,
      reuseExistingServer: false,
      timeout: 30000,
      env: { MOCK_SUPABASE_PORT: String(MOCK_SUPABASE_PORT) },
    },
    {
      command: `npm run dev -- --hostname 127.0.0.1 --port ${REVIEWS_APP_PORT}`,
      url: `http://127.0.0.1:${REVIEWS_APP_PORT}`,
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_SUPABASE_PORT}`,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "e2e-mock-publishable-key",
      },
    },
  ],
});
