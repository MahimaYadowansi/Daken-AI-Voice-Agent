import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env';
import { paths } from './src/config/paths';

const desktopChrome = { ...devices['Desktop Chrome'] };

export default defineConfig({
  testDir: './tests',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: env.workers,
  // Headed runs on Windows can take 40s+ just to close the browser (antivirus scanning the
  // temp Chrome profile on delete) - 60s left no room for that on top of the test itself.
  timeout: 120_000,
  expect: { timeout: 10_000 },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    [
      'allure-playwright',
      {
        resultsDir: 'allure-results',
        detail: true,
        suiteTitle: true,
        links: {
          issue: { nameTemplate: 'Issue #%s', urlTemplate: 'https://github.com/%s/issues' },
        },
        categories: [
          { name: 'Login / form defects', matchedStatuses: ['failed'], messageRegex: '.*[Ll]ogin.*' },
          { name: 'Timeouts', matchedStatuses: ['broken'], traceRegex: '.*(Timeout|timed out).*' },
          { name: 'Other product defects', matchedStatuses: ['failed'] },
          { name: 'Test / framework defects', matchedStatuses: ['broken'] },
        ],
        environmentInfo: {
          ENV: env.name,
          BASE_URL: env.baseUrl,
          LOGIN_PATH: env.loginPath,
          PROTECTED_PATH: env.protectedPath,
          BROWSERS: env.allBrowsers ? 'chromium, firefox, webkit' : 'chromium',
          WORKERS: String(env.workers),
          NODE_VERSION: process.version,
          OS: process.platform,
        },
      },
    ],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],

  use: {
    baseURL: env.baseUrl,
    trace: env.trace,
    video: env.video,
    screenshot: env.screenshot,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    testIdAttribute: 'data-testid',
    // The real site registers a service worker, which can keep a browser context alive for
    // tens of seconds during close() - blocking it avoids the resulting teardown timeouts.
    serviceWorkers: 'block',
  },

  projects: [
    // --- Authentication state: create user via API -> log in -> save storage state -------------
    { name: 'setup', testMatch: /.*\.setup\.ts/, teardown: 'cleanup-auth' },
    // Runs after every project that depends on "setup" has finished: deletes the user again.
    { name: 'cleanup-auth', testMatch: /.*\.teardown\.ts/ },

    // --- Anonymous tests (each test creates and removes its own data) ------------------------
    { name: 'chromium', use: desktopChrome, testIgnore: '**/authenticated/**' },
    ...(env.allBrowsers
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: '**/authenticated/**' },
          { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: '**/authenticated/**' },
        ]
      : []),

    // --- Tests that start already logged in (reuse storage state) ----------------------------
    {
      name: 'chromium-authenticated',
      testMatch: '**/authenticated/**/*.spec.ts',
      dependencies: ['setup'],
      use: { ...desktopChrome, storageState: paths.authFile },
    },
  ],
});
