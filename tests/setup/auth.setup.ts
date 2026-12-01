import fs from 'fs';
import { env } from '../../src/config/env';
import { paths } from '../../src/config/paths';
import { test as setup } from '../../src/fixtures';

/**
 * Logs in ONCE with the seed user (SEED_USER_EMAIL / SEED_USER_PASSWORD) and saves cookies +
 * localStorage to .auth/user.json. Tests in the "chromium-authenticated" project start with
 * that state and skip the login UI entirely.
 */
setup('authenticate and save storage state', async ({ page, loginPage, dashboardPage }) => {
  setup.skip(
    !env.seedUser.email || !env.seedUser.password,
    'No seed user configured: set SEED_USER_EMAIL / SEED_USER_PASSWORD in .env.local or CI secrets',
  );

  fs.mkdirSync(paths.authDir, { recursive: true });

  await loginPage.goto();
  await loginPage.login(env.seedUser.email, env.seedUser.password);
  await dashboardPage.expectLoggedIn();

  await page.context().storageState({ path: paths.authFile });
});
