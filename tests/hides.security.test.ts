/**
 * "Hide from the brand", tested against the real running app:
 *  - only the admin can hide or un-hide (not a brand, not a logged-out visitor,
 *    not another website)
 *  - a reason and a name are required
 *  - while hidden, the data is not in the brand's API answer, page HTML or
 *    React data stream; after un-hiding it is back
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { brands, get, login, startTarget, type Target } from "./helpers/server";

let t: Target;
const cookies: Record<string, string> = {};
const PEAK = "peak-and-pine-coffee";
// Clearly labelled: on the live site these entries stay in the hide log.
const REASON = "Automated security test: checks that hidden data never reaches the brand";
const ADMIN_NAME = "Automated test";

beforeAll(async () => {
  t = await startTarget();
  cookies.admin = await login(t, "admin", t.adminPassword);
  for (const b of brands) cookies[b.id] = await login(t, b.id, t.brandPasswords[b.id]);
}, 60_000);
afterAll(() => t?.stop());

const post = (path: string, body: unknown, cookie?: string, headers: Record<string, string> = {}) =>
  fetch(`${t.base}${path}`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
    body: JSON.stringify(body),
  });
const postForm = (path: string, body: Record<string, string>, cookie: string) =>
  fetch(`${t.base}${path}`, { method: "POST", redirect: "manual", headers: { cookie }, body: new URLSearchParams(body) });

const report = async (brandId: string) => (await get(t, "/api/brand/report", cookies[brandId])).json();
const log = async () => (await (await get(t, "/api/admin/hides", cookies.admin)).json()).hides as { id: string; brandId: string; removedAt: string | null }[];
const active = async () => (await log()).filter((h) => !h.removedAt);
async function pageAndStream(brandId: string) {
  const html = await (await get(t, "/brand", cookies[brandId])).text();
  let res = await get(t, "/brand", cookies[brandId], { RSC: "1" });
  if (res.status === 307 && res.headers.get("location")?.includes("_rsc")) res = await get(t, res.headers.get("location")!, cookies[brandId], { RSC: "1" });
  return { html, rsc: await res.text() };
}
const hideBody = { brandId: PEAK, section: "balance", reason: REASON, hiddenBy: ADMIN_NAME };

describe("who can hide", () => {
  it("logged out: 401", async () => {
    expect((await post("/api/admin/hides", hideBody)).status).toBe(401);
    expect((await post("/api/admin/hides/remove", { id: "x", removedBy: "x" })).status).toBe(401);
    expect((await get(t, "/api/admin/hides")).status).toBe(401);
  });

  it.each(brands.map((b) => b.id))("brand %s: 403 for hiding, un-hiding and reading the log", async (id) => {
    expect((await post("/api/admin/hides", { ...hideBody, brandId: id }, cookies[id])).status).toBe(403);
    expect((await postForm("/api/admin/hides", { ...hideBody, brandId: id }, cookies[id])).status).toBe(403);
    expect((await post("/api/admin/hides/remove", { id: "x", removedBy: "x" }, cookies[id])).status).toBe(403);
    expect((await get(t, "/api/admin/hides", cookies[id])).status).toBe(403);
  });

  it("admin, but the request comes from another website: 403", async () => {
    expect((await post("/api/admin/hides", hideBody, cookies.admin, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("none of the refused requests hid anything", async () => {
    expect(await active()).toEqual([]);
  });
});

describe("a reason and a name are required", () => {
  it.each([
    [{ reason: "" }, 400],
    [{ reason: "short" }, 400],
    [{ hiddenBy: "" }, 400],
    [{ section: "internalNotes" }, 400],
    [{ brandId: "no-such-brand" }, 404],
  ])("%o → %i, nothing hidden", async (over, status) => {
    expect((await post("/api/admin/hides", { ...hideBody, ...over }, cookies.admin)).status).toBe(status);
    expect(await active()).toEqual([]);
  });

  it("a form post with a made-up brand redirects only within this site", async () => {
    const r = await postForm("/api/admin/hides", { ...hideBody, brandId: "https://evil.example", reason: "" }, cookies.admin);
    expect(r.status).toBe(303);
    expect(new URL(r.headers.get("location")!).origin).toBe(t.base);
    expect(r.headers.get("location")).toMatch(/\/admin\?hide=unknown-brand/);
  });
});

describe("while hidden, the data never leaves the server", () => {
  let before: { summary: { balance: number; dailySpendPace: number }; weeks: { balance: number }[] };
  let secret: string[];
  let hideId: string;

  beforeAll(async () => {
    before = await report(PEAK);
    // Every balance figure the brand normally receives, as it appears in JSON and on the page.
    const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    secret = [before.summary.balance, ...before.weeks.map((w) => w.balance)].flatMap((n) => [String(n), fmt(n)]);
    const r = await post("/api/admin/hides", hideBody, cookies.admin);
    expect(r.status).toBe(201);
    hideId = (await r.json()).hide.id;
  });

  it("the API answer has no balance, top-ups or spending pace", async () => {
    const v = await report(PEAK);
    expect(v.hidden).toEqual(["balance"]);
    expect(v.summary.balance).toBeNull();
    expect(v.summary.dailySpendPace).toBeNull();
    expect(v.totals.topUps).toBeNull();
    const json = JSON.stringify(v);
    for (const s of secret) expect(json).not.toContain(s);
  });

  it("the page HTML and React data stream have none of the balance figures", async () => {
    const { html, rsc } = await pageAndStream(PEAK);
    expect(html).toContain("Temporarily unavailable");
    for (const text of [html, rsc]) {
      for (const s of secret) expect(text).not.toContain(s);
      expect(text).not.toContain(REASON);
      expect(text).not.toContain(ADMIN_NAME);
    }
  });

  it("asking for it another way changes nothing", async () => {
    const v = await (await get(t, "/api/brand/report?hidden=&include=balance&section=balance", cookies[PEAK])).json();
    expect(v.summary.balance).toBeNull();
  });

  it("other brands are not affected", async () => {
    for (const b of brands.filter((x) => x.id !== PEAK)) expect((await report(b.id)).summary.balance).not.toBeNull();
  });

  it("the admin still sees everything, plus the reason in the log", async () => {
    const html = await (await get(t, `/admin/brands/${PEAK}`, cookies.admin)).text();
    expect(html).toContain(REASON);
    const preview = await (await get(t, `/admin/brands/${PEAK}/preview`, cookies.admin)).text();
    expect(preview).toContain("Temporarily unavailable");
  });

  it("after un-hiding, the brand sees its balance again and the log keeps the entry", async () => {
    expect((await post("/api/admin/hides/remove", { id: hideId, removedBy: "" }, cookies.admin)).status).toBe(400);
    expect((await post("/api/admin/hides/remove", { id: hideId, removedBy: ADMIN_NAME }, cookies.admin)).status).toBe(200);
    expect((await report(PEAK)).summary.balance).toBe(before.summary.balance);
    const entry = (await log()).find((h) => h.id === hideId)!;
    expect(entry.removedAt).not.toBeNull();
  });
});

describe("the admin page forms", () => {
  it("hide and un-hide a section with plain form posts", async () => {
    const withCampaigns = brands.find((b) => b.id !== PEAK)!.id;
    const r = await postForm("/api/admin/hides", { brandId: withCampaigns, section: "campaigns", reason: REASON, hiddenBy: ADMIN_NAME }, cookies.admin);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toContain(`/admin/brands/${withCampaigns}?hide=hidden`);
    const v = await report(withCampaigns);
    expect(v.campaigns).toBeNull();
    expect(v.hidden).toEqual(["campaigns"]);

    const id = (await active()).find((h) => h.brandId === withCampaigns)!.id;
    const r2 = await postForm("/api/admin/hides/remove", { id, brandId: withCampaigns, removedBy: ADMIN_NAME }, cookies.admin);
    expect(r2.headers.get("location")).toContain("hide=removed");
    expect((await report(withCampaigns)).campaigns).not.toBeNull();
  });
});
