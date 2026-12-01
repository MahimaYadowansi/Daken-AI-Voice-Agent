import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

export type EnvName = 'qa' | 'staging' | 'production';

const ALIASES: Record<string, EnvName> = {
  qa: 'qa',
  staging: 'staging',
  stage: 'staging',
  stg: 'staging',
  prod: 'production',
  production: 'production',
};

const requested = (process.env.ENV ?? 'qa').trim().toLowerCase();
const name = ALIASES[requested];
if (!name) {
  throw new Error(`Unknown ENV "${requested}". Use one of: qa, staging, production`);
}

const root = process.cwd();
const envFile = path.join(root, `.env.${name}`);
if (!fs.existsSync(envFile)) {
  throw new Error(`Environment file not found: ${envFile}`);
}

// dotenv never overrides existing variables, so precedence is:
// real process env (CI) > .env.local (secrets) > .env.<ENV>
dotenv.config({ path: path.join(root, '.env.local'), quiet: true });
dotenv.config({ path: envFile, quiet: true });

const str = (key: string, fallback = ''): string => (process.env[key] ?? fallback).trim();
const num = (key: string, fallback: number): number => {
  const n = Number(process.env[key]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const baseUrl = str('BASE_URL');
if (!baseUrl) {
  throw new Error(`BASE_URL is not set in ${path.basename(envFile)}`);
}

export const env = {
  name,
  isCI: !!process.env.CI,
  isProduction: name === 'production',

  baseUrl,
  loginPath: str('LOGIN_PATH', '/login'),
  protectedPath: str('PROTECTED_PATH', '/dashboard'),

  /** Known-good account used for the "valid login" test and the storage-state setup. Put the password in .env.local / CI secrets. */
  seedUser: {
    email: str('SEED_USER_EMAIL'),
    password: str('SEED_USER_PASSWORD'),
  },

  logLevel: str('LOG_LEVEL', 'info'),
  workers: num('WORKERS', 2),
  trace: str('TRACE', 'retain-on-failure') as 'on' | 'off' | 'retain-on-failure' | 'on-first-retry',
  video: str('VIDEO', 'retain-on-failure') as 'on' | 'off' | 'retain-on-failure' | 'on-first-retry',
  screenshot: str('SCREENSHOT', 'only-on-failure') as 'on' | 'off' | 'only-on-failure',
  allBrowsers: str('ALL_BROWSERS', 'false').toLowerCase() === 'true',
} as const;

export type Env = typeof env;
