/**
 * "Hide from the brand": the rules, with a fake clock (so the 7-day expiry is
 * tested without waiting), and proof that hidden data is left out of what the
 * server builds for the brand.
 */
import { describe, expect, it } from "vitest";
import { toBrandView, brandIds } from "../src/lib/views";
import { activeSections, endHide, newHide, stateOf, SECTION_KEYS, type HideRecord } from "../src/lib/hides/rules";
import { BRAND_ALLOWED, keyPaths } from "./helpers/allow-list";

const DAY = 24 * 3600 * 1000;
const t0 = new Date("2026-12-03T09:00:00Z");
const at = (days: number) => new Date(t0.getTime() + days * DAY);
const ctx = (log: HideRecord[] = [], now = t0, id = "h1") => ({ brandExists: (b: string) => brandIds().includes(b), log, now, id });
const good = { brandId: "peak-and-pine-coffee", section: "balance", reason: "Talking to the brand about the top-up first", hiddenBy: "Dana" };

function hide(over: Partial<typeof good> = {}, log: HideRecord[] = [], now = t0): HideRecord {
  const h = newHide({ ...good, ...over }, ctx(log, now));
  if (typeof h === "string") throw new Error(h);
  return h;
}

describe("hide rules", () => {
  it("records who, what, why and when, and ends 7 days later", () => {
    const h = hide();
    expect(h).toMatchObject({ brandId: "peak-and-pine-coffee", section: "balance", hiddenBy: "Dana", removedAt: null });
    expect(h.createdAt).toBe(t0.toISOString());
    expect(Date.parse(h.expiresAt) - t0.getTime()).toBe(7 * DAY);
  });

  it("is active for 7 days, then ends by itself", () => {
    const log = [hide()];
    expect(activeSections(log, "peak-and-pine-coffee", at(6.99))).toEqual(["balance"]);
    expect(activeSections(log, "peak-and-pine-coffee", at(7))).toEqual([]);
    expect(stateOf(log[0], at(8))).toBe("expired");
  });

  it("only affects the brand it was set for", () => {
    const log = [hide()];
    for (const id of brandIds().filter((b) => b !== "peak-and-pine-coffee")) expect(activeSections(log, id, t0)).toEqual([]);
  });

  it.each([
    [{ reason: "" }, "missing-reason"],
    [{ reason: "   too short " }, "missing-reason"],
    [{ hiddenBy: "  " }, "missing-name"],
    [{ section: "internalNotes" }, "bad-section"],
    [{ section: "__proto__" }, "bad-section"],
    [{ brandId: "no-such-brand" }, "unknown-brand"],
  ])("refuses %o → %s", (over, code) => {
    expect(newHide({ ...good, ...over }, ctx())).toBe(code);
  });

  it("refuses non-text input", () => {
    expect(newHide({ ...good, reason: { a: 1 } }, ctx())).toBe("missing-reason");
    expect(newHide({ ...good, section: ["balance"] }, ctx())).toBe("bad-section");
  });

  it("won't hide the same section twice at once, but can again after it ended", () => {
    const log = [hide()];
    expect(newHide(good, ctx(log))).toBe("already-hidden");
    expect(typeof newHide(good, ctx(log, at(7.5), "h2"))).toBe("object");
  });

  it("can be ended early by a named admin; the log keeps the entry", () => {
    const log = [hide()];
    expect(endHide(log, "h1", "", at(1))).toBe("missing-name");
    expect(endHide(log, "nope", "Sam", at(1))).toBe("not-found");
    const ended = endHide(log, "h1", "Sam", at(1)) as HideRecord;
    expect(ended).toMatchObject({ id: "h1", removedBy: "Sam", removedAt: at(1).toISOString(), reason: good.reason });
    expect(activeSections([ended], "peak-and-pine-coffee", at(1))).toEqual([]);
    expect(endHide([ended], "h1", "Sam", at(2))).toBe("not-active");
  });
});

describe("hidden data is left out on the server", () => {
  const id = "peak-and-pine-coffee";
  const full = toBrandView(id)!;
  const balanceStrings = [
    String(full.summary.balance),
    ...full.weeks.map((w) => String(w.balance)),
    `"topUps":${full.totals!.topUps}`,
    `"dailySpendPace":${full.summary.dailySpendPace}`,
  ];

  it("balance: no balance, top-up or spending pace values in the brand's data", () => {
    const v = toBrandView(id, ["balance"])!;
    expect(v.hidden).toEqual(["balance"]);
    expect(v.summary.balance).toBeNull();
    expect(v.summary.dailySpendPace).toBeNull();
    expect(v.totals!.topUps).toBeNull();
    expect(v.weeks.every((w) => w.balance === null && w.topUp === null)).toBe(true);
    const json = JSON.stringify(v);
    for (const s of balanceStrings) expect(json).not.toContain(s);
    // everything else is still there
    expect(v.summary.cpaNewLastFullWeek).toBe(full.summary.cpaNewLastFullWeek);
    expect(v.weeks.length).toBe(full.weeks.length);
  });

  it("weekly: no weekly rows or totals", () => {
    const v = toBrandView(id, ["weekly"])!;
    expect(v.weeks).toEqual([]);
    expect(v.totals).toBeNull();
  });

  it("campaigns: no campaign rows", () => {
    const v = toBrandView("nordwell", ["campaigns"])!;
    expect(full.campaigns).toBeNull(); // Peak has none anyway
    expect(toBrandView("nordwell")!.campaigns!.length).toBeGreaterThan(0);
    expect(v.campaigns).toBeNull();
    expect(JSON.stringify(v)).not.toMatch(/Prospecting|Retargeting/);
  });

  it.each(brandIds())("%s with everything hidden still only sends allowed fields", (b) => {
    const extra = keyPaths(toBrandView(b, [...SECTION_KEYS])).filter((k) => !BRAND_ALLOWED.includes(k));
    expect(extra).toEqual([]);
  });

  it("the hide's reason and the admin's name are never part of the brand's data", () => {
    const v = JSON.stringify(toBrandView(id, ["balance"]));
    expect(v).not.toContain(good.reason);
    expect(v).not.toContain("Dana");
  });
});

describe("finding the online storage settings", async () => {
  const { findRedisConfig } = await import("../src/lib/hides/store");
  it.each([
    [{ KV_REST_API_URL: "https://a.upstash.io", KV_REST_API_TOKEN: "t" }],
    [{ UPSTASH_REDIS_REST_URL: "https://a.upstash.io", UPSTASH_REDIS_REST_TOKEN: "t" }],
    [{ STORAGE_KV_REST_API_URL: "https://a.upstash.io", STORAGE_KV_REST_API_TOKEN: "t" }],
    [{ STORAGE_REST_API_URL: "https://a.upstash.io", STORAGE_REST_API_TOKEN: "t" }],
  ])("accepts %o", (env) => {
    expect(findRedisConfig(env)).toEqual({ url: "https://a.upstash.io", token: "t" });
  });
  it("ignores a read-only token, a missing token, and non-https addresses", () => {
    expect(findRedisConfig({ KV_REST_API_URL: "https://a.upstash.io", KV_REST_API_READ_ONLY_TOKEN: "r" })).toBeNull();
    expect(findRedisConfig({ KV_REST_API_URL: "http://a", KV_REST_API_TOKEN: "t" })).toBeNull();
    expect(findRedisConfig({ KV_URL: "rediss://x", REDIS_URL: "rediss://x" })).toBeNull();
  });
});
