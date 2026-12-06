/**
 * Starts the real production build (`next start`) with test-only passwords,
 * or points at a deployed site when SECURITY_BASE_URL is set.
 *
 * Local:  npm run build && npm run test:security
 * Live:   SECURITY_BASE_URL=https://... TEST_ADMIN_PASSWORD=... TEST_BRAND_PASSWORDS='{"nordwell":"..."}' npm run test:security
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { hashPassword } from "../../src/lib/auth/password";

export type Brand = { id: string; name: string; vertical: string; accountManager: string; brandContact: string; paymentTerms: string; internalNotes: string };
export const brands = JSON.parse(readFileSync("data/clean/brands.json", "utf8")) as Brand[];
export const weekly = JSON.parse(readFileSync("data/clean/weekly.json", "utf8")) as { brandId: string; internalComment: string | null }[];

export type Target = {
  base: string;
  secret: string | null; // known only for a local server (lets tests forge expired tokens)
  adminPassword: string;
  brandPasswords: Record<string, string>;
  stop: () => void;
  isLocal: boolean;
};

/** Options let a test restart the app with the same secret but a changed password. */
export type StartOptions = { secret?: string; adminPassword?: string; brandPasswords?: Record<string, string> };

// Same password → same stored hash, like a value that stays unchanged in Vercel's settings.
const hashes = new Map<string, string>();
const hashOnce = (pw: string) => hashes.get(pw) ?? (hashes.set(pw, hashPassword(pw)), hashes.get(pw)!);

export async function startTarget(opts: StartOptions = {}): Promise<Target> {
  if (process.env.SECURITY_BASE_URL) {
    return {
      base: process.env.SECURITY_BASE_URL.replace(/\/$/, ""),
      secret: null,
      adminPassword: process.env.TEST_ADMIN_PASSWORD ?? "",
      brandPasswords: JSON.parse(process.env.TEST_BRAND_PASSWORDS ?? "{}"),
      stop: () => {},
      isLocal: false,
    };
  }
  const port = 3210 + Math.floor(Math.random() * 500);
  const secret = opts.secret ?? randomBytes(32).toString("base64url");
  const adminPassword = opts.adminPassword ?? "test-admin-" + randomBytes(6).toString("hex");
  const brandPasswords =
    opts.brandPasswords ?? Object.fromEntries(brands.map((b) => [b.id, `test-${b.id}-${randomBytes(6).toString("hex")}`]));
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production" as const,
    SESSION_SECRET: secret,
    HIDES_STORE: "memory",
    ADMIN_PASSWORD_HASH: hashOnce(adminPassword),
    BRAND_PASSWORD_HASHES: JSON.stringify(Object.fromEntries(Object.entries(brandPasswords).map(([k, v]) => [k, hashOnce(v)]))),
  };
  const child: ChildProcess = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env,
    stdio: "ignore",
  });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${base}/login`);
      if (r.ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { base, secret, adminPassword, brandPasswords, stop: () => child.kill(), isLocal: true };
}

export async function login(t: Target, username: string, password: string): Promise<string> {
  const r = await fetch(`${t.base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify({ username, password }),
  });
  if (r.status !== 200) throw new Error(`login ${username} failed: ${r.status}`);
  const cookie = r.headers.getSetCookie().find((c) => c.startsWith("session="));
  if (!cookie) throw new Error("no session cookie");
  return cookie.split(";")[0];
}

export const get = (t: Target, path: string, cookie?: string, headers: Record<string, string> = {}) =>
  fetch(`${t.base}${path}`, { redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...headers } });
