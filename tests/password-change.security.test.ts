/**
 * Changing a password logs out everyone using the old one.
 * Starts the real app, logs in, then restarts it with the same session secret
 * but a new password for the admin and for one brand (what happens when a new
 * hash is set in Vercel and the site redeploys).
 * Runs only against a local server: it needs to change passwords.
 */
import { afterAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { brands, get, login, startTarget, type Target } from "./helpers/server";

const live = !!process.env.SECURITY_BASE_URL;
let t: Target | undefined;
afterAll(() => t?.stop());

describe.skipIf(live)("password change", () => {
  it("logs out the changed accounts only, and the new password works", async () => {
    const secret = randomBytes(32).toString("base64url");
    const adminPassword = "old-admin-" + randomBytes(6).toString("hex");
    const brandPasswords = Object.fromEntries(brands.map((b) => [b.id, `old-${b.id}-${randomBytes(6).toString("hex")}`]));
    const [changed, unchanged] = brands.map((b) => b.id);

    t = await startTarget({ secret, adminPassword, brandPasswords });
    const before = {
      admin: await login(t, "admin", adminPassword),
      changed: await login(t, changed, brandPasswords[changed]),
      unchanged: await login(t, unchanged, brandPasswords[unchanged]),
    };
    expect((await get(t, "/api/admin/overview", before.admin)).status).toBe(200);
    expect((await get(t, "/api/brand/report", before.changed)).status).toBe(200);
    t.stop();

    const newBrand = `new-${changed}-${randomBytes(6).toString("hex")}`;
    const newAdmin = "new-admin-" + randomBytes(6).toString("hex");
    t = await startTarget({ secret, adminPassword: newAdmin, brandPasswords: { ...brandPasswords, [changed]: newBrand } });

    // Old sessions for changed passwords no longer work, for pages and APIs.
    expect((await get(t, "/api/admin/overview", before.admin)).status).toBe(401);
    expect((await get(t, "/api/brand/report", before.changed)).status).toBe(401);
    const page = await get(t, "/brand", before.changed);
    expect(page.headers.get("location")).toMatch(/\/login$/);
    // An account whose password did not change stays logged in.
    expect((await get(t, "/api/brand/report", before.unchanged)).status).toBe(200);
    // Old passwords fail, new ones work.
    await expect(login(t, changed, brandPasswords[changed])).rejects.toThrow(/401/);
    expect((await get(t, "/api/brand/report", await login(t, changed, newBrand))).status).toBe(200);
    expect((await get(t, "/api/admin/overview", await login(t, "admin", newAdmin))).status).toBe(200);
  }, 60_000);
});
