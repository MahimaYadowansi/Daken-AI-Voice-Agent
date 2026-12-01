import fs from 'fs';
import path from 'path';

/** Loads a JSON file from src/test-data. Used to drive data-driven tests. */
export function loadTestData<T>(fileName: string): T {
  const file = path.join(__dirname, '..', 'test-data', fileName);
  return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
}
