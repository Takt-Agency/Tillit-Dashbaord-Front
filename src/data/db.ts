// The demo database: the seeded data, plus what the team changed since, kept in this browser.
// Dashboard-Back replaces this file and mock.ts; nothing outside src/services reads them.
import { seed, type Database } from './mock';

const KEY = 'tillit-dashboard-demo-v3';
/** the demo is dated around today: past this age it is built again */
const MAX_AGE = 7 * 86_400_000;

let createdAt = Date.now();

function load(): Database {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { at: number; db: Database };
      if (Date.now() - saved.at < MAX_AGE) {
        createdAt = saved.at;
        return saved.db;
      }
    }
  } catch {
    /* unreadable or blocked storage: start from the seed */
  }
  return seed();
}

export const db: Database = load();

/** Keeps the current state for the next visit. */
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: createdAt, db }));
  } catch {
    /* private mode or storage full: the changes last until the next reload */
  }
}

/** Forgets every change and builds the demo again. */
export function resetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
  createdAt = Date.now();
  Object.assign(db, seed());
}
