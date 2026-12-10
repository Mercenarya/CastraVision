import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Base URL - update for your environments
const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const STAGING_URL = process.env.STAGING_URL || 'https://staging.castravision.com';

export default defineConfig({
  testDir: './test',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    process.env.CI ? ['github'] : ['list'],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15000,
    navigationTimeout: 30000,
  },
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,
    },
    toMatchSnapshot: {
      threshold: 0.2,
    },
  },
  outputDir: 'test-results/',
  snapshotDir: './test/visual/snapshots',
  projects: [
    // ============ E2E PROJECTS ============
    {
      name: 'e2e-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/e2e/**/*.spec.ts',
    },
    {
      name: 'e2e-firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: '**/e2e/**/*.spec.ts',
    },
    {
      name: 'e2e-webkit',
      use: { ...devices['Desktop Safari'] },
      testMatch: '**/e2e/**/*.spec.ts',
    },
    // Mobile
    {
      name: 'e2e-mobile-chrome',
      use: { ...devices['Pixel 7'] },
      testMatch: '**/e2e/**/*.spec.ts',
    },
    {
      name: 'e2e-mobile-safari',
      use: { ...devices['iPhone 15'] },
      testMatch: '**/e2e/**/*.spec.ts',
    },

    // ============ VISUAL REGRESSION ============
    {
      name: 'visual-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
      },
      testMatch: '**/visual/**/*.spec.ts',
    },
    {
      name: 'visual-tablet',
      use: {
        ...devices['iPad Pro'],
        viewport: { width: 1024, height: 768 },
      },
      testMatch: '**/visual/**/*.spec.ts',
    },
    {
      name: 'visual-mobile',
      use: {
        ...devices['iPhone 15'],
      },
      testMatch: '**/visual/**/*.spec.ts',
    },
    {
      name: 'visual-ultrawide',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 2560, height: 1440 },
      },
      testMatch: '**/visual/**/*.spec.ts',
    },

    // ============ ACCESSIBILITY ============
    {
      name: 'a11y-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/a11y/**/*.spec.ts',
    },
    {
      name: 'a11y-webkit',
      use: { ...devices['Desktop Safari'] },
      testMatch: '**/a11y/**/*.spec.ts',
    },

    // ============ PERFORMANCE ============
    {
      name: 'performance-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
        // Enable performance metrics
        launchOptions: {
          args: [
            '--enable-precise-memory-info',
            '--enable-gpu-benchmarking',
            '--enable-gpu-rasterization',
          ],
        },
      },
      testMatch: '**/performance/**/*.spec.ts',
    },
    {
      name: 'performance-lighthouse',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
      },
      testMatch: '**/performance/lighthouse/**/*.spec.ts',
    },

    // ============ COMPONENT TESTS (Playwright CT) ============
    {
      name: 'component-chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/component/**/*.spec.ts',
    },

    // ============ STAGING / PRODUCTION SMOKE ============
    {
      name: 'staging-smoke',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: STAGING_URL,
      },
      testMatch: '**/e2e/smoke/**/*.spec.ts',
    },
  ],
  // Global setup/teardown
  globalSetup: require.resolve('./test/utils/global-setup.ts'),
  globalTeardown: require.resolve('./test/utils/global-teardown.ts'),
  // Web server for local dev
  webServer: {
    command: 'npm run dev',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});