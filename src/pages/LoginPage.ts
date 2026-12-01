import { expect, Locator, Page, TestInfo } from '@playwright/test';
import { env } from '../config/env';
import { pathRegex } from '../utils/helpers';
import { Logger } from '../utils/logger';
import { BasePage } from './BasePage';

/**
 * Locators use several fallback strategies (data-testid, name/type, label, placeholder, role)
 * chained with .or() because the real markup of daken.in's login form has not been confirmed
 * yet. Once confirmed, trim this down to the one strategy that actually matches.
 */
export class LoginPage extends BasePage {
  constructor(page: Page, log: Logger, testInfo: TestInfo) {
    super(page, log, testInfo);
  }

  // ---- locators -------------------------------------------------------
  private get email(): Locator {
    return this.page.getByPlaceholder("you@company.com");
      
  }

  private get password(): Locator {
    // getByLabel("Password") also matches the show/hide toggle button, whose
    // aria-label "Show password" contains "password" as a substring - target the
    // actual <input type="password"> directly instead.
    return this.page.locator('input[type="password"]');
  }

  private get rememberMeCheckBox():Locator{
    return this.page.getByRole('checkbox', {name : 'Remember me'} );
  }

  private get submitButton(): Locator {
    // Exact "Log in" / "Sign in" only - a loose "continue" match previously caught the
    // disabled "Continue with Google" button, which sits earlier in the DOM and is never
    // clickable, causing clicks to retry against it for the full action timeout.
    return this.page.getByRole('button', { name: 'Log in'});
      
  }

  // ---- actions --------------------------------------------------------
  async goto(): Promise<void> {
    await this.open(env.loginPath);
    await this.step('Wait for login form', async () => {
      await expect(this.email).toBeVisible();
    });
  }

  async login(email: string, password: string): Promise<void> {
    await this.step(`Log in as "${email || '(empty)'}"`, async () => {
      await this.fill(this.email, email, 'email');
      await this.fill(this.password, password, 'password', true);
      await this.click(this.submitButton, 'Login button');
    });
  }

  //------Remember me---------------------------------------------------

  async rememberMe(email: string, password: string): Promise<void> {
    await this.step(`Log in as "${email || '(empty)'}"`, async () => {
      await this.fill(this.email, email, 'email');
      await this.fill(this.password, password, 'password', true);
      await this.click(this.rememberMeCheckBox,'Remember me');
      await this.click(this.submitButton, 'Login button');
    });
  }

  // ---- assertions -----------------------------------------------------
  async expectFormVisible(): Promise<void> {
    await this.step('Verify login form is displayed', async () => {
      await expect(this.email).toBeVisible();
      await expect(this.password).toBeVisible();
      await expect(this.submitButton).toBeVisible();
      //await expect(this.password).toHaveAttribute('type', 'password');
    });
  }

  /** Rejection = still on the login page (and, if a pattern is given, a matching error is shown). */
  async expectLoginRejected(expectedError?: string): Promise<void> {
    await this.step(`Verify login was rejected${expectedError ? ` with "${expectedError}"` : ''}`, async () => {
      if (expectedError) {
        const pattern = new RegExp(expectedError, 'i');
        // Native HTML5 "required"/"pattern" messages (e.g. "Please fill out this field") are
        // shown by the browser's own validation bubble, not as DOM text, so they can't be read
        // through a locator - the input's validationMessage property has to be checked directly.
        const [emailMessage, passwordMessage] = await Promise.all([
          this.email.evaluate((el: HTMLInputElement) => el.validationMessage),
          this.password.evaluate((el: HTMLInputElement) => el.validationMessage),
        ]);
        if (!pattern.test(emailMessage) && !pattern.test(passwordMessage)) {
          // Backend-rendered banners don't use any confirmed class/attribute, so match on
          // visible text directly rather than guessing at the real markup.
          await expect(this.page.getByText(pattern).first()).toBeVisible();
        }
      } else {
        await this.page.waitForLoadState('networkidle').catch(() => undefined);
      }
      await expect(this.page).toHaveURL(pathRegex(env.loginPath));
    });
  }
}
