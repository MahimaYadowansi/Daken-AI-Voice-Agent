import path from 'path';

const root = process.cwd();

export const paths = {
  authDir: path.join(root, '.auth'),
  /** Playwright storage state (cookies + localStorage) of the logged-in user */
  authFile: path.join(root, '.auth', 'user.json'),
  logsDir: path.join(root, 'logs'),

  /** Screenshots taken at the start / end of every test */
  screenshotsDir: path.join(root, 'screenshots'),
  /** Screenshots taken when a test fails, kept separate so failures are easy to find */
  failureScreenshotsDir: path.join(root, 'screenshots', 'failures'),
};
