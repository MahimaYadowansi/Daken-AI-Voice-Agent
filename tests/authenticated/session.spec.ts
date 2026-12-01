import { expect, test } from '../../src/fixtures';

// Runs in the "chromium-authenticated" project: the browser starts already logged in (storage state).
test.describe('Authenticated session', () => {
  test('AU-001 logged-in user can open a protected page without logging in again', { tag: ['@smoke', '@auth'] }, async ({ dashboardPage }) => {
    await dashboardPage.gotoProtected();
    await dashboardPage.expectLoggedIn();
  });

  test('AU-002 session survives a page reload', { tag: ['@regression', '@auth'] }, async ({ dashboardPage, page }) => {
    await dashboardPage.gotoProtected();
    await page.reload();
    await dashboardPage.expectLoggedIn();
  });

  test('AU-003 logged-in user visiting the login page is not shown the login form', { tag: ['@regression', '@auth'] }, async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });
});
