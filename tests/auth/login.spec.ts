import { env } from '../../src/config/env';
import { expect, test } from '../../src/fixtures';
import { DashboardPage } from '../../src/pages/DashboardPage';
import { LoginPage } from '../../src/pages/LoginPage';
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
const hasLockoutUser = !!env.lockoutUser.email && !!env.lockoutUser.password;

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  // test('LG-001 login form is displayed with all required controls', { tag: ['@smoke', '@ui'] }, async ({ loginPage }) => {
  //   await loginPage.expectFormVisible();
  // });

  // test('LG-002 registered user can log in with valid credentials', { tag: ['@smoke', '@regression'] }, async ({ loginPage, dashboardPage }) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   await loginPage.login(env.seedUser.email, env.seedUser.password);
  //   await dashboardPage.expectLoggedIn();
  // });

  
  // test('LG-003 login is rejected for a wrong password', { tag: ['@regression', '@negative'] }, async ({ loginPage }) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   await loginPage.login(env.seedUser.email, `${env.seedUser.password}_wrong`);
  //   await loginPage.expectLoginRejected();
  // });
  
  // test('LG-011 Remember me keeps the user logged in after reopening the app', { tag: ['@regression', '@smoke'] }, async ({ loginPage, dashboardPage, page, log }, testInfo) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   await loginPage.rememberMe(env.seedUser.email, env.seedUser.password);
  //   await dashboardPage.expectLoggedIn();

  //   // "Remember me" persists via the browser context (cookies/local storage), not the page, so
  //   // close this tab and open a fresh one on the same context to simulate reopening the app.
  //   // Note: this only proves the session survives a tab close WHILE the context stays open - it
  //   // passes the same way regardless of remember-me, since cookies live at the context level, not
  //   // the tab. LG-016 tests the actual remember-me-specific contract (cookie lifetime).
  //   const context = page.context();
  //   await page.close();
  //   const reopenedPage = await context.newPage();
  //   const reopenedDashboard = new DashboardPage(reopenedPage, log, testInfo);
  //   await reopenedDashboard.gotoProtected();
  //   await reopenedDashboard.expectLoggedIn();
  // });

  // test('LG-013 Logging out ends the remembered session', { tag: ['@regression', '@smoke'] }, async ({ loginPage, dashboardPage, page, log }, testInfo) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   await loginPage.rememberMe(env.seedUser.email, env.seedUser.password);
  //   await dashboardPage.expectLoggedIn();
  //   await dashboardPage.logout();
  //   await dashboardPage.expectLoggedOut();
    
  //   // Reopen on the same context: logout must clear the "remember me" session, not just this tab.
  //   const context = page.context();
  //   await page.close();
  //   const reopenedPage = await context.newPage();
  //   const reopenedDashboard = new DashboardPage(reopenedPage, log, testInfo);
  //   await reopenedDashboard.gotoProtected();
  //   await reopenedDashboard.expectLoggedOut();
  // });

  // test('LG-014 Password visibility toggle shows and hides the typed password', { tag: ['@regression', '@ui'] }, async ({ loginPage }) => {
  //   await loginPage.expectPasswordFieldType('password');
  //   await loginPage.togglePasswordVisibility();
  //   await loginPage.expectPasswordFieldType('text');
  //   await loginPage.togglePasswordVisibility();
  //   await loginPage.expectPasswordFieldType('password');
  // });

  // test('LG-015 Login succeeds with a mixed-case email', { tag: ['@regression'] }, async ({ loginPage, dashboardPage }) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   // Whitespace is covered separately (LG-N08, login.negative.json): the email input is
  //   // type="email", so the browser's own native validation rejects any whitespace in the value
  //   // before the request ever reaches the backend - that's a client-side format rule, not a
  //   // backend case/whitespace-normalization question, so testing it together with case here
  //   // would conflate the two and block this assertion from ever running.
  //   await loginPage.login(env.seedUser.email.toUpperCase(), env.seedUser.password);
  //   await dashboardPage.expectLoggedIn();
  // });

  test('LG-016 "Remember me" produces a longer-lived session than a normal login', { tag: ['@regression', '@smoke'] }, async ({ browser, log }, testInfo) => {
    test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    // A tab close/reopen in the SAME context can't tell remember-me apart from a normal login
    // (see the note on LG-011) - the real contract is the session's own expiry, so compare that
    // directly, each login in its own fresh context to keep the sessions apart.
    //
    // daken.in has no cookie-based session at all (confirmed via a diagnostic login - cookies()
    // is empty before and after): auth is token-based, stored in localStorage as bb_access_token
    // / bb_refresh_token, each with its own bb_*_expires_at timestamp. "Remember me" is expected
    // to show up as a longer-lived refresh token, not a cookie.
    const rememberedContext = await browser.newContext();
    const normalContext = await browser.newContext();
    try {
      const rememberedPage = await rememberedContext.newPage();
      const normalPage = await normalContext.newPage();
      const rememberedLogin = new LoginPage(rememberedPage, log, testInfo);
      const rememberedDashboard = new DashboardPage(rememberedPage, log, testInfo);
      const normalLogin = new LoginPage(normalPage, log, testInfo);
      const normalDashboard = new DashboardPage(normalPage, log, testInfo);

      // bb_refresh_expires_at is stored as an ISO-8601 timestamp string (not epoch millis). The
      // two logins happen several seconds apart in wall-clock time, so comparing raw expiry
      // timestamps would be skewed by that gap - comparing each session's lifetime (expiry minus
      // the moment that login completed) instead removes that noise.
      const readRefreshLifetimeMs = (page: typeof rememberedPage) =>
        page.evaluate(() => Date.parse(window.localStorage.getItem('bb_refresh_expires_at') ?? '') - Date.now());

      await rememberedLogin.goto();
      await rememberedLogin.rememberMe(env.seedUser.email, env.seedUser.password);
      await rememberedDashboard.expectLoggedIn();
      const rememberedLifetimeMs = await readRefreshLifetimeMs(rememberedPage);

      await normalLogin.goto();
      await normalLogin.login(env.seedUser.email, env.seedUser.password);
      await normalDashboard.expectLoggedIn();
      const normalLifetimeMs = await readRefreshLifetimeMs(normalPage);

      expect(Number.isFinite(rememberedLifetimeMs), 'remember-me login should store a refresh token expiry').toBe(true);
      expect(Number.isFinite(normalLifetimeMs), 'normal login should store a refresh token expiry').toBe(true);

      // Both lifetimes are computed a few hundred ms apart, so a bare toBeGreaterThan would pass
      // or fail on that noise alone whenever the two TTLs are actually equal. Require a margin
      // clearly bigger than that noise (1 hour) so the assertion reflects a real difference in
      // session lifetime, not scheduling jitter between the two sequential logins.
      const ONE_HOUR_MS = 60 * 60 * 1000;
      expect(rememberedLifetimeMs).toBeGreaterThan(normalLifetimeMs + ONE_HOUR_MS);
    } finally {
      await rememberedContext.close();
      await normalContext.close();
    }
  });

  // test('LG-017 An invalidated session is treated as logged out', { tag: ['@regression', '@security'] }, async ({ loginPage, dashboardPage, page }) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
  //   await loginPage.login(env.seedUser.email, env.seedUser.password);
  //   await dashboardPage.expectLoggedIn();

  //   // Simulates an expired/invalidated session by wiping client-side auth state directly - a
  //   // live site's real token TTL / server-side eviction can't be fast-forwarded from the test.
  //   await page.context().clearCookies();
  //   await page.evaluate(() => {
  //     localStorage.clear();
  //     sessionStorage.clear();
  //   });

  //   await dashboardPage.gotoProtected();
  //   await dashboardPage.expectLoggedOut();
  // });

  // test('LG-018 Logging in from a second session does not break the first', { tag: ['@regression'] }, async ({ browser, log }, testInfo) => {
  //   test.skip(!hasSeedUser, 'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD');
    // Two separate browser contexts = two fully independent sessions (own cookies/storage),
    // unlike LG-011/LG-016 which reuse one context's storage across tabs.
  //   const contextA = await browser.newContext();
  //   const contextB = await browser.newContext();
  //   try {
  //     const pageA = await contextA.newPage();
  //     const pageB = await contextB.newPage();
  //     const loginA = new LoginPage(pageA, log, testInfo);
  //     const dashboardA = new DashboardPage(pageA, log, testInfo);
  //     const loginB = new LoginPage(pageB, log, testInfo);
  //     const dashboardB = new DashboardPage(pageB, log, testInfo);

  //     await loginA.goto();
  //     await loginA.login(env.seedUser.email, env.seedUser.password);
  //     await dashboardA.expectLoggedIn();

  //     await loginB.goto();
  //     await loginB.login(env.seedUser.email, env.seedUser.password);
  //     await dashboardB.expectLoggedIn();

  //     // Document current behavior: does logging in elsewhere invalidate the first session?
  //     await dashboardA.gotoProtected();
  //     await dashboardA.expectLoggedIn();
  //   } finally {
  //     await contextA.close();
  //     await contextB.close();
  //   }
  // });

//   test('LG-019 Repeated failed logins lock or rate-limit the account', { tag: ['@regression', '@security'] }, async ({ loginPage }) => {
//     test.skip(
//       !hasLockoutUser,
//       'No dedicated lockout-test account configured: set LOCKOUT_USER_EMAIL / LOCKOUT_USER_PASSWORD. ' +
//         'Do NOT reuse the shared seed user here - this test intentionally fails login repeatedly and would lock it.',
//     );
//     for (let attempt = 0; attempt < env.lockoutThreshold; attempt++) {
//       await loginPage.login(env.lockoutUser.email, `${env.lockoutUser.password}_wrong`);
//       await loginPage.expectLoginRejected();
//     }
//     // One more attempt, this time with the CORRECT password: if lockout/rate-limiting kicked in,
//     // even valid credentials must still be rejected.
//     await loginPage.login(env.lockoutUser.email, env.lockoutUser.password);
//     await loginPage.expectLoginRejected('locked|too many attempts|try again later');
//   });

//   // ---- data-driven negative cases (src/test-data/login.negative.json) -----------------------
//   for (const tc of negativeCases) {
//     test(`${tc.id} login is rejected: ${tc.title}`, { tag: ['@regression', '@negative'] }, async ({ loginPage }) => {
//       await loginPage.login(tc.email, tc.password);
//       await loginPage.expectLoginRejected(tc.expectedError);
//     });
//   }
// });



// test.describe('Login - protected pages', () => {
//   test('LG-012 anonymous visitor is redirected to login when opening a protected page', { tag: ['@smoke', '@security'] }, async ({ dashboardPage, page }) => {
//     await dashboardPage.gotoProtected();
//     await expect(page).toHaveURL('/login');
//   });
});
