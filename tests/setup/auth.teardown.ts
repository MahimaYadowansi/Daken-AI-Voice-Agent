import fs from 'fs';
import { paths } from '../../src/config/paths';
import { test as teardown } from '../../src/fixtures';

/** Removes the saved storage-state files once every authenticated test has finished. */
teardown('remove storage state', async ({ log }) => {
  fs.rmSync(paths.authDir, { recursive: true, force: true });
  log.info('Removed .auth directory');
});
