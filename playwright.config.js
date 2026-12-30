import { defineConfig, devices } from '@playwright/test';
import { HR, RETURNS, SHARES, WITH } from './e2e/companies.js';

const PORT = 4390;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  timeout: 40_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL ?? `http://localhost:${PORT}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
    // a build machine has no graphics card, so the map is drawn in software there
    launchOptions: {
      args: ['--mute-audio', ...(process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])],
    },
  },
  projects: [
    { name: 'laptop', use: { viewport: { width: 1280, height: 760 } } },
    { name: 'phone', testMatch: /layout|trip/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `node scripts/make-public.mjs && node scripts/site-local.mjs ${PORT}`,
        // companies of the tests: two that share an address, and one whose address returns letters
        env: {
          TEST_BOXES: JSON.stringify({
            [WITH.slug]: HR,
            [SHARES.slug]: HR.toUpperCase(),
            [RETURNS.slug]: 'returned@company.test',
          }),
        },
        url: `http://localhost:${PORT}`,
        reuseExistingServer: false,
      },
});
