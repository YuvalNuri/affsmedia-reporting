/**
 * Runs the security tests against the live site, using the logins in
 * online-passwords.txt (git-ignored). The passwords are read here and passed
 * to the tests directly; they are never printed.
 *
 * Usage: npx tsx scripts/test-live.ts https://affsmedia-reporting.vercel.app
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const base = process.argv[2];
if (!base?.startsWith("https://")) {
  console.error("Give the live address, e.g. npx tsx scripts/test-live.ts https://affsmedia-reporting.vercel.app");
  process.exit(1);
}

const logins: Record<string, string> = {};
for (const line of readFileSync("online-passwords.txt", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([a-z0-9-]+)\s+(\S+)$/);
  if (m) logins[m[1]] = m[2];
}
const { admin, ...brands } = logins;
if (!admin || !Object.keys(brands).length) {
  console.error("online-passwords.txt has no admin or brand logins.");
  process.exit(1);
}

const r = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run", "--reporter=verbose", "--testTimeout=20000", "--hookTimeout=60000", "tests/security.test.ts", "tests/hides.security.test.ts", "tests/password-change.security.test.ts"],
  {
    stdio: "inherit",
    env: { ...process.env, SECURITY_BASE_URL: base, TEST_ADMIN_PASSWORD: admin, TEST_BRAND_PASSWORDS: JSON.stringify(brands) },
  },
);
process.exit(r.status ?? 1);
