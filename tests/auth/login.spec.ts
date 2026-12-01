import { env } from '../../src/config/env';
import { expect, test } from '../../src/fixtures';
import { DashboardPage } from '../../src/pages/DashboardPage';
import { loadTestData } from '../../src/utils/testData';

interface LoginNegativeCase {
  id: string;
  title: string;
  email: string;
  password: string;
  expectedError?: string;
}

const negativeCases = loadTestData<LoginNegativeCase[]>('login.negative.json');
const hasSeedUser = !!env.seedUser.email && !!env.seedUser.password;

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('LG-001 login form is displayed with all required controls', { tag: ['@smoke', '@ui'] }, async ({ loginPage }) => {
    await loginPage.expectFormVisible();
  });

  test('LG-002 registered user can log in with valid credentials', { tag: ['@smoke', '@regression'] }, async ({ loginPage, dashboardPage }) => {
    test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    await loginPage.login(env.seedUser.email, env.seedUser.password);
    await dashboardPage.expectLoggedIn();
  });

  
  test('LG-003 login is rejected for a wrong password', { tag: ['@regression', '@negative'] }, async ({ loginPage }) => {
    test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    await loginPage.login(env.seedUser.email, `${env.seedUser.password}_wrong`);
    await loginPage.expectLoginRejected();
  });
  
  test('LG-011 Remember me keeps the user logged in after reopening the app', { tag: ['@regression', '@smoke'] }, async ({ loginPage, dashboardPage, page, log }, testInfo) => {
    test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    await loginPage.rememberMe(env.seedUser.email, env.seedUser.password);
    await dashboardPage.expectLoggedIn();

    // "Remember me" persists via the browser context (cookies/local storage), not the page, so
    // close this tab and open a fresh one on the same context to simulate reopening the app.
    const context = page.context();
    await page.close();
    const reopenedPage = await context.newPage();
    const reopenedDashboard = new DashboardPage(reopenedPage, log, testInfo);
    await reopenedDashboard.gotoProtected();
    await reopenedDashboard.expectLoggedIn();
  });

  test('LG-013 Logging out ends the remembered session', { tag: ['@regression', '@smoke'] }, async ({ loginPage, dashboardPage, page, log }, testInfo) => {
    test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    await loginPage.rememberMe(env.seedUser.email, env.seedUser.password);
    await dashboardPage.expectLoggedIn();
    await dashboardPage.logout();
    await dashboardPage.expectLoggedOut();
    
    // Reopen on the same context: logout must clear the "remember me" session, not just this tab.
    const context = page.context();
    await page.close();
    const reopenedPage = await context.newPage();
    const reopenedDashboard = new DashboardPage(reopenedPage, log, testInfo);
    await reopenedDashboard.gotoProtected();
    await reopenedDashboard.expectLoggedOut();
  });


  // ---- data-driven negative cases (src/test-data/login.negative.json) -----------------------
  for (const tc of negativeCases) {
    test(`${tc.id} login is rejected: ${tc.title}`, { tag: ['@regression', '@negative'] }, async ({ loginPage }) => {
      await loginPage.login(tc.email, tc.password);
      await loginPage.expectLoginRejected(tc.expectedError);
    });
  }
});



test.describe('Login - protected pages', () => {
  test('LG-012 anonymous visitor is redirected to login when opening a protected page', { tag: ['@smoke', '@security'] }, async ({ dashboardPage, page }) => {
    await dashboardPage.gotoProtected();
    await expect(page).toHaveURL('/login');
  });
});
