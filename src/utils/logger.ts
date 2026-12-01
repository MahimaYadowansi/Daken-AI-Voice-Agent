import fs from 'fs';
import path from 'path';
import winston from 'winston';
import Transport from 'winston-transport';
import { env } from '../config/env';
import { paths } from '../config/paths';

export type Logger = winston.Logger;

const SENSITIVE_KEY = /(pass(word|wd)?|pwd|token|secret|authorization|api[-_]?key|cookie)/i;

/** Deep-copies a value, masking anything that looks like a secret. Safe to log. */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SENSITIVE_KEY.test(k) ? '***' : redact(v)]),
    );
  }
  return value;
}

/** Collects formatted log lines in memory so they can be attached to the test report. */
class MemoryTransport extends Transport {
  readonly lines: string[] = [];
  log(info: Record<symbol, unknown>, next: () => void): void {
    this.lines.push(String(info[Symbol.for('message')]));
    next();
  }
}

export interface TestLogger {
  log: Logger;
  /** all lines logged so far (for report attachment) */
  lines: () => string[];
  filePath: string;
}

const slugify = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);

/**
 * One logger per test: prints to the console, writes logs/<env>/<test>.log,
 * and keeps an in-memory copy that the fixture attaches to the HTML / Allure report.
 */
export function createTestLogger(title: string, uniqueSuffix: string): TestLogger {
  const dir = path.join(paths.logsDir, env.name);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${slugify(title)}-${uniqueSuffix}.log`);
  const memory = new MemoryTransport({ level: 'debug' });

  const log = winston.createLogger({
    level: 'debug',
    format: winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
      winston.format.printf(({ timestamp, level, message }) => `${timestamp} | ${String(level).toUpperCase().padEnd(5)} | ${message}`),
    ),
    transports: [
      new winston.transports.Console({ level: env.logLevel }),
      new winston.transports.File({ filename: filePath, level: 'debug' }),
      memory,
    ],
  });

  return { log, lines: () => memory.lines, filePath };
}

/** Plain logger for code that runs outside a test (e.g. config / global scripts). */
export const rootLogger: Logger = winston.createLogger({
  level: env.logLevel,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.printf(({ timestamp, level, message }) => `${timestamp} | ${String(level).toUpperCase().padEnd(5)} | ${message}`),
  ),
  transports: [new winston.transports.Console()],
});
