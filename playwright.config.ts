import { defineConfig, devices } from '@playwright/test'

import { BOT, env, NEXT_SITE, SITE_A } from './tests/widget/env'

export default defineConfig({
  testDir: 'tests/widget',
  fullyParallel: true,
  timeout: 15_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  workers: 4,
  use: { baseURL: SITE_A, trace: 'retain-on-failure' },
  projects: [
    { name: 'chrome', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'safari', use: devices['Desktop Safari'] },
    { name: 'iphone', use: { ...devices['iPhone SE'], viewport: { width: 360, height: 640 } } },
  ],
  webServer: [
    // The production build, so run "pnpm build" first.
    { command: 'pnpm exec next start -p 4100', url: `${BOT}/healthz`, env, reuseExistingServer: false },
    { command: 'pnpm exec next start widget/samples/next -p 4105', url: NEXT_SITE, reuseExistingServer: false },
    { command: 'pnpm exec tsx tests/widget/site.ts', url: `${SITE_A}/plain.html`, reuseExistingServer: false },
  ],
})
