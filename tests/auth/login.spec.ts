import { env } from '../../src/config/env';
import { expect, test } from '../../src/fixtures';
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

  // ---- data-driven negative cases (src/test-data/login.negative.json) -----------------------
  for (const tc of negativeCases) {
    test(`${tc.id} login is rejected: ${tc.title}`, { tag: ['@regression', '@negative'] }, async ({ loginPage }) => {
      await loginPage.login(tc.email, tc.password);
      await loginPage.expectLoginRejected(tc.expectedError);
    });
  }
});

test.describe('Login - protected pages', () => {
  test('LG-010 anonymous visitor is redirected to login when opening a protected page', { tag: ['@smoke', '@security'] }, async ({ dashboardPage, page }) => {
    await dashboardPage.gotoProtected();
    await expect(page).toHaveURL('/login');
  });
});
