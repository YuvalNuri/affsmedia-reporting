/**
 * Creates .env.local for running the app on this computer:
 *  - a random session secret
 *  - a random password for the admin and for every brand in data/clean/brands.json
 * Only hashes go into .env.local. The plain passwords are written to
 * local-passwords.txt so you can log in; both files are git-ignored.
 *
 * Usage: npx tsx scripts/setup-local-env.ts          (refuses to overwrite)
 *        npx tsx scripts/setup-local-env.ts --force
 *
 * The same three values (SESSION_SECRET, ADMIN_PASSWORD_HASH,
 * BRAND_PASSWORD_HASHES) are what you paste into Vercel's settings.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/lib/auth/password";

const words = ["amber", "birch", "cobalt", "delta", "ember", "fjord", "garnet", "harbor", "indigo", "juniper", "kelp", "lumen", "maple", "nectar", "onyx", "pepper", "quartz", "raven", "saffron", "tundra", "umber", "velvet", "willow", "zephyr"];
const pick = () => words[randomBytes(1)[0] % words.length];
const makePassword = () => `${pick()}-${pick()}-${pick()}-${randomBytes(2).readUInt16BE() % 9000 + 1000}`;

if (existsSync(".env.local") && !process.argv.includes("--force")) {
  console.error(".env.local already exists. Use --force to replace it (all passwords change).");
  process.exit(1);
}

const brands = JSON.parse(readFileSync("data/clean/brands.json", "utf8")) as { id: string; name: string }[];
const lines: string[] = [];
const adminPassword = makePassword();
lines.push(`admin                      ${adminPassword}`);
const brandHashes: Record<string, string> = {};
for (const b of brands) {
  const pw = makePassword();
  brandHashes[b.id] = hashPassword(pw);
  lines.push(`${b.id.padEnd(26)} ${pw}`);
}

writeFileSync(
  ".env.local",
  [
    `SESSION_SECRET=${randomBytes(32).toString("base64url")}`,
    `ADMIN_PASSWORD_HASH=${hashPassword(adminPassword)}`,
    `BRAND_PASSWORD_HASHES='${JSON.stringify(brandHashes)}'`,
    "HIDES_STORE=memory",
    "",
  ].join("\n"),
);
writeFileSync(
  "local-passwords.txt",
  ["Local logins (username, password). Do not commit or share.", "", ...lines, ""].join("\n"),
);
console.log(`Wrote .env.local and local-passwords.txt (admin + ${brands.length} brands).`);
