import { Locator, Page, test, TestInfo } from '@playwright/test';
import { Logger } from '../utils/logger';

/**
 * Base class of every page object. Gives each action:
 *  - a named step in the HTML / Allure report (test.step)
 *  - a log line before and after (▶ / ✔ / ✖) with duration
 *  - that same log line attached *inside* the step, so the HTML and Allure report show,
 *    per step, exactly what happened and how long it took - not just the step title.
 */
export abstract class BasePage {
  constructor(
    protected readonly page: Page,
    protected readonly log: Logger,
    protected readonly testInfo: TestInfo,
  ) {}

  protected async step<T>(title: string, body: () => Promise<T>): Promise<T> {
    return test.step(title, async () => {
      this.log.info(`STEP ▶ ${title}`);
      const started = Date.now();
      try {
        const result = await body();
        const line = `STEP ✔ ${title} (${Date.now() - started}ms)`;
        this.log.info(line);
        await this.testInfo.attach(`step-log: ${title}`, { body: line, contentType: 'text/plain' });
        return result;
      } catch (err) {
        const line = `STEP ✖ ${title} (${Date.now() - started}ms) - ${(err as Error).message.split('\n')[0]}`;
        this.log.error(line);
        await this.testInfo.attach(`step-log: ${title}`, { body: line, contentType: 'text/plain' });
        throw err;
      }
    });
  }

  async open(path: string): Promise<void> {
    await this.step(`Open page "${path}"`, async () => {
      await this.page.goto(path, { waitUntil: 'domcontentloaded' });
      this.log.debug(`Landed on ${this.page.url()}`);
    });
  }

  protected async fill(locator: Locator, value: string, label: string, sensitive = false): Promise<void> {
    await this.step(`Enter ${label}: ${sensitive ? '***' : value === '' ? '(empty)' : value}`, async () => {
      await locator.fill(value);
    });
  }

  protected async click(locator: Locator, label: string): Promise<void> {
    await this.step(`Click ${label}`, async () => {
      await locator.click();
    });
  }
}
