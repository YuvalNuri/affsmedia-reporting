/**
 * Password hashing with scrypt (built into Node). Only hashes are stored;
 * the plain password is never saved anywhere.
 *
 * Format: scrypt:N:r:p:salt:hash (base64url). No "$" characters, so the
 * value is safe in .env files, which treat "$" as a variable.
 */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64url");
  if (expected.length !== KEYLEN) return false;
  const actual = scryptSync(password.normalize("NFKC"), Buffer.from(saltB64, "base64url"), KEYLEN, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}

/** Used when the username doesn't exist, so a wrong username takes as long as a wrong password. */
export const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));
