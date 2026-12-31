import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // The acceptance suites need Django and run from playwright.acceptance.config.ts.
  testIgnore: ['acceptance/**'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  // The build is a separate step (`npm run test:e2e` builds first), so the 60 s webServer start-up
  // timeout covers only the preview server. A slow build on a small host no longer fails the run
  // before a test starts. `npx playwright test` on its own needs an existing `dist` (run
  // `npm run build` first).
  webServer: {
    command: 'npm run preview -- --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
