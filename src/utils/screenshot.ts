import fs from 'fs';
import path from 'path';
import { Page, TestInfo } from '@playwright/test';
import { paths } from '../config/paths';
import { Logger } from './logger';

const pad = (n: number, len = 2): string => String(n).padStart(len, '0');

/** Filesystem-safe local timestamp, e.g. "2026-11-28_21-15-03-123". */
export function timestamp(date = new Date()): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_` +
    `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`
  );
}

const slugify = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export type ScreenshotPhase = 'start' | 'end' | 'failure';

/**
 * Captures a full-page screenshot, saves it to disk (screenshots/ or screenshots/failures/),
 * and attaches it to the test so it shows up in both the Playwright HTML report and Allure.
 * Never throws: a screenshot failure must not fail the test itself.
 */
export async function captureScreenshot(page: Page, testInfo: TestInfo, log: Logger, phase: ScreenshotPhase): Promise<void> {
  const dir = phase === 'failure' ? paths.failureScreenshotsDir : paths.screenshotsDir;
  fs.mkdirSync(dir, { recursive: true });

  const testSlug = slugify(testInfo.titlePath.slice(1).join('-')) || 'test';
  const fileName = `${testSlug}__${phase}__${timestamp()}.png`;
  const filePath = path.join(dir, fileName);

  try {
    await page.screenshot({ path: filePath, fullPage: true, timeout: 10_000 });
    await testInfo.attach(`screenshot-${phase}`, { path: filePath, contentType: 'image/png' });
    log.info(`SCREENSHOT [${phase}] saved: ${filePath}`);
  } catch (err) {
    log.warn(`SCREENSHOT [${phase}] could not be captured - ${(err as Error).message}`);
  }
}
