import { describe, expect, it } from "vitest";
import { toBrandView, toAdminOverview, toAdminBrandDetail, brandIds } from "../src/lib/views";
import { ratios, runningBalances, sum } from "../src/lib/metrics";

import { BRAND_ALLOWED, keyPaths } from "./helpers/allow-list";

describe("brand view allow-list", () => {
  it.each(brandIds())("%s: every field sent is on the allow-list", (id) => {
    const extra = keyPaths(toBrandView(id)).filter((k) => !BRAND_ALLOWED.includes(k));
    expect(extra).toEqual([]);
  });
  it("unknown brand gives nothing", () => {
    expect(toBrandView("not-a-brand")).toBeNull();
  });
});

describe("numbers", () => {
  it("ratios are weighted totals, not averages of weekly ratios", () => {
    const t = sum([
      { spend: 100, impressions: 1000, linkClicks: 10, metaPurchases: 1, orders: 1, newCustomers: 1, revenue: 50 },
      { spend: 900, impressions: 9000, linkClicks: 90, metaPurchases: 9, orders: 9, newCustomers: 3, revenue: 450 },
    ]);
    expect(ratios(t).cpaNew).toBe(250); // 1000 / 4, not (100 + 300) / 2
  });
  it("untracked weeks are left out of CPA instead of counting as zero orders", () => {
    const t = sum([
      { spend: 100, impressions: 1, linkClicks: 1, metaPurchases: 5, orders: 4, newCustomers: 2, revenue: 80 },
      { spend: 100, impressions: 1, linkClicks: 1, metaPurchases: 5, orders: null, newCustomers: null, revenue: null },
    ]);
    expect(ratios(t).cpa).toBe(25);
    expect(t.spend).toBe(200);
  });
  it("balances match what the sheet reported", () => {
    const o = toAdminOverview();
    const bal = Object.fromEntries(o.cards.map((c) => [c.brand.id, c.status.balance]));
    expect(bal).toEqual({ nordwell: 23168.28, "lumera-skin": 2370.49, "peak-and-pine-coffee": -4477 });
    expect(runningBalances([{ topUp: 100, spend: 50, managementFee: 7.5, balanceInSheet: null }])).toEqual([42.5]);
  });
  it("attention list flags what a person would want to see first", () => {
    const titles = toAdminOverview().attention.map((a) => `${a.severity} ${a.brandId} ${a.title}`);
    expect(titles.slice(0, 3).every((x) => x.startsWith("red"))).toBe(true);
    expect(titles.some((x) => /peak-and-pine-coffee .*credit/.test(x))).toBe(true);
    expect(titles.some((x) => /lumera-skin Budget runs out/.test(x))).toBe(true);
    expect(titles.some((x) => /nordwell .*Prospecting \| Video/.test(x))).toBe(true);
    expect(titles.some((x) => /opportunity nordwell/.test(x))).toBe(true);
  });
});

describe("data fixes, as the admin sees them", () => {
  it("groups the cell-level log into one readable entry per problem", () => {
    const d = toAdminBrandDetail("nordwell")!;
    const byIssue = Object.fromEntries(d.corrections.map((g) => [g.issue, g]));
    expect(d.corrections.map((g) => g.issue)).toEqual(["D4", "D1", "D2", "D9"]);
    expect(byIssue.D4.highlight).toBe("Our fee was under-billed by $138.27 for W47.");
    expect(byIssue.D4.changes).toContainEqual({ what: "W47 · Spend", before: "$5,195.32", after: "$6,117.14" });
    expect(byIssue.D2.weeks).toEqual(["W44", "W47"]);
    expect(d.correctionCount).toBe(d.corrections.reduce((s, g) => s + g.cellCount, 0));
  });

  it("shows untracked values as 'not tracked', not 0", () => {
    const g = toAdminBrandDetail("lumera-skin")!.corrections.find((x) => x.issue === "D6")!;
    expect(g.changes).toContainEqual({ what: "W45 · Orders", before: "0", after: "not tracked" });
  });
});

describe("brands only get what is in their own sheet", () => {
  it("no target, fee %, vertical, market or start date", () => {
    for (const id of brandIds()) expect(Object.keys(toBrandView(id)!.brand)).toEqual(["name"]);
  });

  it("no estimated month spend without daily data; the week so far instead", () => {
    const peak = toBrandView("peak-and-pine-coffee")!;
    expect(peak.summary.spendThisMonth).toBeNull();
    expect(peak.summary.currentWeek).toEqual({ week: 49, daysWithData: 3, spend: 3143.98 });
    expect(toBrandView("nordwell")!.summary.spendThisMonth).toBeGreaterThan(0);
  });

  it("the note about recalculated totals shows until its end date, then disappears", () => {
    expect(toBrandView("nordwell", [], new Date("2027-01-31T23:00:00Z"))!.totalsNote).toMatch(/calculated from the weekly numbers/);
    expect(toBrandView("nordwell", [], new Date("2027-02-01T00:00:00Z"))!.totalsNote).toBeNull();
    expect(toBrandView("nordwell", ["weekly"], new Date("2026-12-06T00:00:00Z"))!.totalsNote).toBeNull();
  });
});
