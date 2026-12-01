import { test as base } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { createTestLogger, Logger } from '../utils/logger';
import { captureScreenshot } from '../utils/screenshot';

interface Fixtures {
  log: Logger;
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
}

export const test = base.extend<Fixtures>({
  // One logger per test; its lines are attached to the HTML + Allure report at the end.
  log: async ({}, use, testInfo) => {
    const title = testInfo.titlePath.slice(1).join(' › ');
    const { log, lines } = createTestLogger(title, `w${testInfo.workerIndex}-r${testInfo.retry}`);
    log.info(`TEST START  ${title}`);
    log.info(`Context     project=${testInfo.project.name} retry=${testInfo.retry}`);
    await use(log);
    log.info(`TEST END    status=${testInfo.status} expected=${testInfo.expectedStatus} duration=${testInfo.duration}ms`);
    await testInfo.attach('execution-log', { body: lines().join('\n'), contentType: 'text/plain' });
  },

  // Overrides the built-in `page`: records browser-side problems, and takes a screenshot at the
  // start of the test, plus one at the end - in screenshots/ on pass, screenshots/failures/ on fail.
  page: async ({ page, log }, use, testInfo) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
        log.warn(`BROWSER console.error: ${msg.text().slice(0, 300)}`);
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(`Uncaught: ${err.message}`);
      log.warn(`BROWSER uncaught exception: ${err.message}`);
    });
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.method()} ${req.url()} - ${req.failure()?.errorText}`);
      log.warn(`NETWORK request failed: ${req.method()} ${req.url()} - ${req.failure()?.errorText}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        log.warn(`NETWORK HTTP ${res.status()} ${res.request().method()} ${res.url()}`);
        failedRequests.push(`HTTP ${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });

    await captureScreenshot(page, testInfo, log, 'start');
    await use(page);

    if (testInfo.status === 'failed' || testInfo.status === 'timedOut' || testInfo.status === 'interrupted') {
      await captureScreenshot(page, testInfo, log, 'failure');
    } else if (testInfo.status === 'passed') {
      await captureScreenshot(page, testInfo, log, 'end');
    }

    if (consoleErrors.length) {
      await testInfo.attach('browser-console-errors', { body: consoleErrors.join('\n'), contentType: 'text/plain' });
    }
    if (failedRequests.length) {
      await testInfo.attach('network-failures', { body: failedRequests.join('\n'), contentType: 'text/plain' });
    }
  },

  loginPage: async ({ page, log }, use, testInfo) => {
    await use(new LoginPage(page, log, testInfo));
  },
  dashboardPage: async ({ page, log }, use, testInfo) => {
    await use(new DashboardPage(page, log, testInfo));
  },
});

export { expect } from '@playwright/test';
