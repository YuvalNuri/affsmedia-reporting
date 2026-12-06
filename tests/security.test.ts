/**
 * Security tests against the real running app (not mocks).
 * They try what a curious or malicious brand would try: other brands in the
 * URL or query, admin pages and APIs, forged or edited login cookies, and
 * reading the page source for internal data.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { brands, get, login, startTarget, weekly, type Target } from "./helpers/server";

let t: Target;
const cookies: Record<string, string> = {};

beforeAll(async () => {
  t = await startTarget();
  cookies.admin = await login(t, "admin", t.adminPassword);
  for (const b of brands) cookies[b.id] = await login(t, b.id, t.brandPasswords[b.id]);
}, 60_000);
afterAll(() => t?.stop());

/** Field names and text that must never reach a brand. */
const INTERNAL_KEYS = ["ourCosts", "ourProfit", "internalComment", "internalNotes", "paymentTerms", "accountManager", "brandContact", "feeInSheet", "balanceInSheet", "corrections",
  // From the internal Brands tab, not the brand's own sheet:
  "targetCpaNewCustomer", "managementFeeRate", "vertical", "liveSince"];
/** HTML and the React stream escape "&" differently; compare on decoded text. */
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/\\u0026/g, "&").replace(/&#x27;|&#39;/g, "'");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function forbiddenFor(brandId: string): { label: string; re: RegExp }[] {
  const out: { label: string; re: RegExp }[] = [];
  for (const k of INTERNAL_KEYS) out.push({ label: `key ${k}`, re: new RegExp(`\\b${k}\\b`) });
  for (const b of brands) {
    out.push({ label: `internal note of ${b.id}`, re: new RegExp(escapeRe(b.internalNotes.slice(0, 40))) });
    out.push({ label: `payment terms of ${b.id}`, re: new RegExp(escapeRe(b.paymentTerms)) });
    out.push({ label: `contact of ${b.id}`, re: new RegExp(escapeRe(b.brandContact)) });
    out.push({ label: `account manager of ${b.id}`, re: new RegExp(`\\b${escapeRe(b.accountManager)}\\b`) });
    out.push({ label: `vertical of ${b.id}`, re: new RegExp(escapeRe(b.vertical), "i") });
    if (b.id !== brandId) {
      out.push({ label: `other brand name ${b.name}`, re: new RegExp(escapeRe(b.name), "i") });
      out.push({ label: `other brand id ${b.id}`, re: new RegExp(escapeRe(b.id), "i") });
    }
  }
  for (const w of weekly) if (w.internalComment) out.push({ label: `internal comment`, re: new RegExp(escapeRe(w.internalComment)) });
  return out;
}

function expectClean(text: string, brandId: string) {
  const plain = decode(text);
  const leaks = forbiddenFor(brandId).filter((f) => f.re.test(plain)).map((f) => f.label);
  expect(leaks).toEqual([]);
}

describe("not logged in", () => {
  it.each(["/api/brand/report", "/api/admin/overview", ...brands.map((b) => `/api/admin/brands/${b.id}`)])("%s → 401", async (p) => {
    expect((await get(t, p)).status).toBe(401);
  });
  it.each(["/admin", "/brand", ...brands.map((b) => `/admin/brands/${b.id}`)])("%s → redirect to /login", async (p) => {
    const r = await get(t, p);
    expect([302, 303, 307, 308]).toContain(r.status);
    expect(r.headers.get("location")).toMatch(/\/login$/);
  });
  it("data files have no URL", async () => {
    for (const p of ["/data/clean/weekly.json", "/data/clean/brands.json", "/data/raw/brands.json", "/weekly-and-daily-reports.xlsx", "/.env.local"]) {
      expect((await get(t, p)).status).toBe(404);
    }
  });
});

describe("login", () => {
  it("wrong password and unknown user both get the same answer", async () => {
    const a = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.1" }, body: JSON.stringify({ username: "nordwell", password: "wrong" }) });
    const b = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.1" }, body: JSON.stringify({ username: "no-such-brand", password: "wrong" }) });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(await a.json()).toEqual(await b.json());
  });
  it("a brand's password does not work for another brand or for admin", async () => {
    const [x, y] = brands;
    for (const username of [y.id, "admin"]) {
      const r = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.2" }, body: JSON.stringify({ username, password: t.brandPasswords[x.id] }) });
      expect(r.status).toBe(401);
    }
  });
  // A made-up username, so a run against the live site never locks a real account.
  it("blocks repeated guessing (429 after 5 failures)", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.3" }, body: JSON.stringify({ username: "rate-limit-probe", password: `guess-${i}` }) });
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });
  it("refuses a login form posted from another website", async () => {
    const r = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/x-www-form-urlencoded" }, body: "username=admin&password=x", redirect: "manual" });
    expect(r.status).toBe(403);
  });
  it("session cookie is httpOnly, Secure and SameSite", async () => {
    const r = await fetch(`${t.base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.4" }, body: JSON.stringify({ username: "admin", password: t.adminPassword }) });
    const c = r.headers.getSetCookie().find((x) => x.startsWith("session="))!;
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/Secure/i);
    expect(c).toMatch(/SameSite=lax/i);
  });
});

describe.each(brands.map((b) => [b.id, b] as const))("brand %s", (brandId, brand) => {
  const others = brands.filter((b) => b.id !== brandId);

  it("API returns only its own report", async () => {
    const r = await get(t, "/api/brand/report", cookies[brandId]);
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(JSON.parse(text).brand.name).toBe(brand.name);
    expectClean(text, brandId);
  });

  it("asking for another brand in the URL or query changes nothing", async () => {
    const baseline = await (await get(t, "/api/brand/report", cookies[brandId])).json();
    for (const o of others) {
      for (const p of [`/api/brand/report?brand=${o.id}`, `/api/brand/report?brandId=${o.id}`, `/api/brand/report?id=${o.id}`]) {
        const r = await get(t, p, cookies[brandId]);
        expect(r.status).toBe(200);
        expect(await r.json()).toEqual(baseline); // exactly the brand's own report
      }
      // The page echoes the URL it was asked for (the attacker's own text), so remove
      // that before checking that none of the other brand's data appears.
      const page = await (await get(t, `/brand?brand=${o.id}`, cookies[brandId])).text();
      expect(decode(page)).toContain(brand.name);
      expectClean(decode(page).replaceAll(o.id, ""), brandId);
      expect((await get(t, `/api/brand/report/${o.id}`, cookies[brandId])).status).toBe(404);
      expect([404, 307, 308]).toContain((await get(t, `/brand/${o.id}`, cookies[brandId])).status);
    }
  });

  it("a POST body naming another brand changes nothing", async () => {
    const r = await fetch(`${t.base}/api/brand/report`, { method: "POST", headers: { cookie: cookies[brandId], "content-type": "application/json" }, body: JSON.stringify({ brandId: others[0].id }) });
    expect(r.status).toBe(405);
  });

  it("page HTML and the React data stream contain no internal data", async () => {
    const html = await (await get(t, "/brand", cookies[brandId])).text();
    expect(decode(html)).toContain(brand.name);
    expectClean(html, brandId);
    // The React data stream needs an "_rsc" key in the URL; the server redirects to add it.
    let res = await get(t, "/brand", cookies[brandId], { RSC: "1" });
    if (res.status === 307 && res.headers.get("location")?.includes("_rsc")) res = await get(t, res.headers.get("location")!, cookies[brandId], { RSC: "1" });
    expect(res.headers.get("content-type")).toMatch(/text\/x-component/);
    const rsc = await res.text();
    expect(decode(rsc)).toContain(brand.name);
    expectClean(rsc, brandId);
  });

  it("cannot reach any admin page or admin API", async () => {
    for (const p of ["/admin", ...brands.flatMap((b) => [`/admin/brands/${b.id}`, `/admin/brands/${b.id}/preview`])]) {
      const r = await get(t, p, cookies[brandId]);
      expect([307, 308]).toContain(r.status);
      expect(r.headers.get("location")).toMatch(/\/brand$/);
    }
    for (const p of ["/api/admin/overview", ...brands.map((b) => `/api/admin/brands/${b.id}`)]) {
      expect((await get(t, p, cookies[brandId])).status).toBe(403);
    }
  });
});

describe("forged and edited login cookies", () => {
  const [victim, attacker] = brands;
  const sign = (payload: Record<string, unknown>, secret: string, exp = "1h") =>
    new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuer("affsmedia-reporting").setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(secret));
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

  it("edited payload (switch brand) is rejected", async () => {
    const [h, , s] = cookies[attacker.id].slice("session=".length).split(".");
    const edited = `session=${h}.${b64({ role: "brand", brandId: victim.id, sub: victim.id, iss: "affsmedia-reporting", exp: 9999999999 })}.${s}`;
    expect((await get(t, "/api/brand/report", edited)).status).toBe(401);
  });

  it("edited payload (become admin) is rejected", async () => {
    const [h, , s] = cookies[attacker.id].slice("session=".length).split(".");
    const edited = `session=${h}.${b64({ role: "admin", sub: "admin", iss: "affsmedia-reporting", exp: 9999999999 })}.${s}`;
    expect((await get(t, "/api/admin/overview", edited)).status).toBe(401);
  });

  it("unsigned token (alg none) is rejected", async () => {
    const token = `${b64({ alg: "none", typ: "JWT" })}.${b64({ role: "admin", sub: "admin", iss: "affsmedia-reporting", exp: 9999999999 })}.`;
    expect((await get(t, "/api/admin/overview", `session=${token}`)).status).toBe(401);
  });

  it("token signed with a guessed secret is rejected", async () => {
    const token = await sign({ role: "admin", sub: "admin" }, "x".repeat(40));
    expect((await get(t, "/api/admin/overview", `session=${token}`)).status).toBe(401);
  });

  it("expired token is rejected", async ({ skip }) => {
    if (!t.secret) skip();
    const token = await new SignJWT({ role: "brand", brandId: victim.id })
      .setProtectedHeader({ alg: "HS256" }).setIssuer("affsmedia-reporting").setSubject(victim.id)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 20 * 3600).setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(t.secret!));
    expect((await get(t, "/api/brand/report", `session=${token}`)).status).toBe(401);
  });

  it("validly signed token for a brand that doesn't exist is rejected", async ({ skip }) => {
    if (!t.secret) skip();
    const token = await new SignJWT({ role: "brand", brandId: "ghost-brand" })
      .setProtectedHeader({ alg: "HS256" }).setIssuer("affsmedia-reporting").setSubject("ghost-brand")
      .setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(t.secret!));
    expect((await get(t, "/api/brand/report", `session=${token}`)).status).toBe(401);
  });
});

describe("admin", () => {
  it("sees every brand with internal fields", async () => {
    const r = await get(t, "/api/admin/overview", cookies.admin);
    expect(r.status).toBe(200);
    const o = await r.json();
    expect(o.cards.map((c: { brand: { id: string } }) => c.brand.id).sort()).toEqual(brands.map((b) => b.id).sort());
    expect(JSON.stringify(o)).toContain("internalNotes");
  });
  it("can open every brand page and its brand preview", async () => {
    for (const b of brands) {
      expect((await get(t, `/admin/brands/${b.id}`, cookies.admin)).status).toBe(200);
      const preview = await (await get(t, `/admin/brands/${b.id}/preview`, cookies.admin)).text();
      expect(decode(preview)).toContain(b.name);
    }
  });
  it("is sent to the admin area from the brand page", async () => {
    const r = await get(t, "/brand", cookies.admin);
    expect(r.headers.get("location")).toMatch(/\/admin$/);
  });
});

describe("logout", () => {
  it("clears the cookie", async () => {
    const r = await fetch(`${t.base}/api/auth/logout`, { method: "POST", headers: { cookie: cookies.admin }, redirect: "manual" });
    expect(r.status).toBe(303);
    expect(r.headers.getSetCookie().find((c) => c.startsWith("session="))).toMatch(/Max-Age=0/i);
  });
});
