import "server-only";
/**
 * Login check. Password hashes come from environment variables (set in
 * Vercel), never from the code or the repository:
 *   ADMIN_PASSWORD_HASH     the admin's hash
 *   BRAND_PASSWORD_HASHES   JSON: { "<brand-id>": "<hash>", ... }
 * Adding a brand = adding one entry to BRAND_PASSWORD_HASHES.
 */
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

export function checkLogin(usernameRaw: string, password: string): Session | null {
  const username = usernameRaw.trim().toLowerCase();
  if (!username || !password || password.length > 200) {
    verifyPassword("x", DUMMY_HASH);
    return null;
  }
  if (username === "admin") {
    const hash = process.env.ADMIN_PASSWORD_HASH;
    return verifyPassword(password, hash ?? DUMMY_HASH) && hash ? { role: "admin" } : null;
  }
  const hash = Object.hasOwn(brandHashes(), username) ? brandHashes()[username] : undefined;
  const ok = verifyPassword(password, hash ?? DUMMY_HASH);
  // The brand must also exist in the data; a stale password entry alone is not enough.
  return ok && hash && findBrand(username) ? { role: "brand", brandId: username } : null;
}
