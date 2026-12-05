/**
 * Prints the hash for one password, e.g. to add a new brand on Vercel.
 * Usage: npx tsx scripts/hash-password.ts "the password"
 */
import { hashPassword } from "../src/lib/auth/password";

const pw = process.argv[2];
if (!pw || pw.length < 12) {
  console.error('Usage: npx tsx scripts/hash-password.ts "<password of 12+ characters>"');
  process.exit(1);
}
console.log(hashPassword(pw));
