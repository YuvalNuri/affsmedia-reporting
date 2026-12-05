import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { classifySheet } from "../scripts/etl/import";
import { resolveBrandId, runPipeline } from "../scripts/etl/clean";
import { FIXES } from "../scripts/etl/fixes";
import { loadRawSheets } from "../scripts/etl/util";
import { validate } from "../scripts/etl/validate";
import type { Brand } from "../src/lib/model";

const raw = loadRawSheets();
const ctx = runPipeline(raw);
const week = (brandId: string, w: number) => ctx.weekly.filter((x) => x.brandId === brandId && x.week === w);

describe("data pipeline", () => {
  it("passes every validation check after the fixes", () => {
    expect(validate(ctx)).toEqual([]);
  });

  it("without the fixes, the checks catch the original problems", () => {
    const saved = FIXES.splice(0, FIXES.length);
    try {
      const unfixed = runPipeline(raw);
      const failures = validate(unfixed);
      expect(failures.length).toBe(48);
      expect(new Set(failures.map((f) => f.check))).toEqual(
        new Set(["missing value", "dates", "duplicate week", "balance", "daily = weekly", "tracking", "partial week"]),
      );
      expect(unfixed.problems.length).toBe(28);
    } finally {
      FIXES.push(...saved);
    }
  });

  it("committed data/clean files are exactly what the pipeline produces", () => {
    const read = (n: string) => JSON.parse(readFileSync(`data/clean/${n}`, "utf8"));
    expect(read("weekly.json")).toEqual(JSON.parse(JSON.stringify(ctx.weekly)));
    expect(read("daily.json")).toEqual(JSON.parse(JSON.stringify(ctx.daily)));
    expect(read("brands.json")).toEqual(JSON.parse(JSON.stringify(ctx.brands)));
    expect(read("corrections.json")).toEqual(JSON.parse(JSON.stringify(ctx.corrections)));
  });

  it("D1: Nordwell week 44 appears once, with the version that matches the daily tab", () => {
    const w = week("nordwell", 44);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ orders: 244, newCustomers: 198, revenue: 15003.25, metaPurchases: 270 });
    expect(w[0].flags).toContain("restated");
  });

  it("D4: Nordwell week 47 is rebuilt from the daily tab, fee recalculated and flagged", () => {
    const [w] = week("nordwell", 47);
    expect(w).toMatchObject({ spend: 6117.14, orders: 247, newCustomers: 197, managementFee: 917.57, feeInSheet: 779.3 });
    expect(w.flags).toEqual(expect.arrayContaining(["fee-underbilled", "restated"]));
  });

  it("D5: Lumera spend stored as text is read as a number", () => {
    expect(week("lumera-skin", 39)[0].spend).toBe(4667.65);
    expect(week("lumera-skin", 41)[0].spend).toBe(4450.55);
  });

  it("D6: Lumera week 45 orders are 'not tracked', not zero", () => {
    const [w] = week("lumera-skin", 45);
    expect(w).toMatchObject({ orders: null, newCustomers: null, revenue: null, metaPurchases: 137 });
    expect(w.flags).toContain("tracking-gap");
    const days = ctx.daily.filter((d) => d.brandId === "lumera-skin" && d.date >= "2026-11-02" && d.date <= "2026-11-08");
    expect(days).toHaveLength(14);
    expect(days.every((d) => d.orders === null)).toBe(true);
  });

  it("D8: Peak & Pine text dates become real dates", () => {
    expect(week("peak-and-pine-coffee", 49)[0]).toMatchObject({ startDate: "2026-11-30", endDate: "2026-12-06" });
    expect(week("peak-and-pine-coffee", 37)[0].startDate).toBe("2026-09-07");
  });

  it("D9: week 49 is a partial week of 3 days for every brand", () => {
    for (const b of ctx.brands) {
      const [w] = week(b.id, 49);
      expect(w.daysWithData).toBe(3);
      expect(w.flags).toContain("partial-week");
    }
  });

  it("D2: exactly the three changed weeks are restated, each with a note", () => {
    const restated = ctx.weekly.filter((w) => w.flags.includes("restated")).map((w) => `${w.brandId} ${w.week}`);
    expect(restated.sort()).toEqual(["lumera-skin 45", "nordwell 44", "nordwell 47"]);
    for (const w of ctx.weekly.filter((w) => w.flags.includes("restated"))) expect(w.restatedNote).toBeTruthy();
  });

  it("every correction refers to an issue documented in docs/data-issues.md", () => {
    const doc = readFileSync("docs/data-issues.md", "utf8");
    for (const c of ctx.corrections) expect(doc).toContain(`### ${c.issue}:`);
  });
});

describe("more brands later", () => {
  it("recognises tabs for a new brand by their name pattern", () => {
    expect(classifySheet("INT - Acme weekly")).toEqual({ kind: "internal-weekly", brandName: "Acme" });
    expect(classifySheet("BRAND - Acme weekly")).toEqual({ kind: "brand-weekly", brandName: "Acme" });
    expect(classifySheet("Daily - Acme")).toEqual({ kind: "daily", brandName: "Acme" });
  });

  it("matches short tab names to full brand names, and refuses ambiguous ones", () => {
    const brands = [{ id: "acme-tools", name: "Acme Tools" }, { id: "acme-toys", name: "Acme Toys" }] as Brand[];
    expect(resolveBrandId("Acme Tools", brands)).toBe("acme-tools");
    expect(() => resolveBrandId("Acme", brands)).toThrow();
  });
});
