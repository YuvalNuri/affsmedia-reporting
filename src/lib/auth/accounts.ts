import "server-only";
/**
 * Login check. Password hashes come from environment variables (set in
 * Vercel), never from the code or the repository:
 *   ADMIN_PASSWORD_HASH     the admin's hash
 *   BRAND_PASSWORD_HASHES   JSON: { "<brand-id>": "<hash>", ... }
 * Adding a brand = adding one entry to BRAND_PASSWORD_HASHES.
 */
import { createHmac } from "node:crypto";
import { DUMMY_HASH, verifyPassword } from "./password";
import type { Session } from "./token";
import { findBrand } from "../data";

function brandHashes(): Record<string, string> {
  try {
    const parsed = JSON.parse(process.env.BRAND_PASSWORD_HASHES ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    console.error("BRAND_PASSWORD_HASHES is not valid JSON");
    return {};
  }
}

function currentHash(s: Session): string | undefined {
  if (s.role === "admin") return process.env.ADMIN_PASSWORD_HASH;
  const all = brandHashes();
  return Object.hasOwn(all, s.brandId) ? all[s.brandId] : undefined;
}

/**
 * A short stamp of the account's current password hash, keyed with the
 * session secret (so the cookie reveals nothing about the hash). A new
 * password gives a new stamp.
 */
export function passwordStamp(s: Session): string | null {
  const hash = currentHash(s);
  if (!hash || !process.env.SESSION_SECRET) return null;
  return createHmac("sha256", process.env.SESSION_SECRET).update(hash).digest("base64url").slice(0, 22);
}

/** True while the password the session was created with is still the account's password. */
export function passwordUnchanged(s: Session): boolean {
  const stamp = passwordStamp(s);
  return stamp !== null && s.pv === stamp;
}

export function checkLogin(usernameRaw: string, password: string): Session | null {
  const username = usernameRaw.trim().toLowerCase();
  if (!username || !password || password.length > 200) {
    verifyPassword("x", DUMMY_HASH);
    return null;
  }
  if (username === "admin") {
    const hash = process.env.ADMIN_PASSWORD_HASH;
    return verifyPassword(password, hash ?? DUMMY_HASH) && hash ? withStamp({ role: "admin" }) : null;
  }
  const hash = Object.hasOwn(brandHashes(), username) ? brandHashes()[username] : undefined;
  const ok = verifyPassword(password, hash ?? DUMMY_HASH);
  // The brand must also exist in the data; a stale password entry alone is not enough.
  return ok && hash && findBrand(username) ? withStamp({ role: "brand", brandId: username }) : null;
}

const withStamp = (s: Session): Session => ({ ...s, pv: passwordStamp(s) ?? undefined });
