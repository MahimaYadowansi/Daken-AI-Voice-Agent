import { expect, Locator, Page, TestInfo } from '@playwright/test';
import { env } from '../config/env';
import { pathRegex } from '../utils/helpers';
import { Logger } from '../utils/logger';
import { BasePage } from './BasePage';

/** The authenticated landing area. Rename / extend once the real post-login pages are known. */
export class DashboardPage extends BasePage {
  constructor(page: Page, log: Logger, testInfo: TestInfo) {
    super(page, log, testInfo);
  }

  /**
   * No confirmed "logged in" marker yet, so this falls back to a logout/account control,
   * which is present on almost every authenticated app shell.
   */
  private get loggedInMarker(): Locator {
    return this.page
      .locator('[data-testid*="logout" i], [data-testid*="account" i], [data-testid*="dashboard" i]')
      .or(this.page.getByRole('button', { name: /log ?out|sign ?out/i }))
      .or(this.page.getByRole('link', { name: /log ?out|sign ?out|account|profile/i }))
      .first();
  }

  async gotoProtected(): Promise<void> {
    await this.open(env.protectedPath);
  }

  /** Logged in = we are not on the login page AND an authenticated-only element is visible. */
  async expectLoggedIn(): Promise<void> {
    await this.step('Verify user is logged in', async () => {
      await expect(this.page).not.toHaveURL(pathRegex(env.loginPath));
      await expect(this.loggedInMarker).toBeVisible();
    });
  }
   
  /**
   * Clicks the same fallback marker used by expectLoggedIn(). Since its selector also matches
   * an "account"/"profile" link, confirm the real logout control once the markup is known and
   * narrow this to that element specifically.
   */

  async logout(): Promise<void> {
    await this.click(this.loggedInMarker, 'Logout');
  }

  /** Logged out = redirected to the login page. */
  async expectLoggedOut(): Promise<void> {
    await this.step('Verify user is logged out', async () => {
      await expect(this.page).toHaveURL(pathRegex(env.loginPath));
    });
  }
}
