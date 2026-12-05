/**
 * Slows down password guessing: after 5 failed logins for the same
 * username + IP in 15 minutes, further attempts are refused for a while.
 * Kept in memory, so on serverless hosting each instance counts separately;
 * a shared store (e.g. Redis) would make it global.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, number[]>();

const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

export function isLocked(key: string, now = Date.now()): boolean {
  return recent(key, now).length >= MAX_FAILURES;
}

export function recordFailure(key: string, now = Date.now()): void {
  failures.set(key, [...recent(key, now), now]);
  if (failures.size > 10_000) failures.clear(); // memory guard
}

export function clearFailures(key: string): void {
  failures.delete(key);
}
