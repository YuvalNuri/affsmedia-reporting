/**
 * Checks the clean data. Every rule here was a real problem in the
 * spreadsheet, so these checks keep the problems from coming back.
 *
 * Usage: npx tsx scripts/etl/validate.ts   (exit code 1 if anything fails)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Brand, DailyRow, Meta, WeeklyRow } from "../../src/lib/model";
import { addDays, isMonday, round2 } from "./util";

export type CleanData = { brands: Brand[]; weekly: WeeklyRow[]; daily: DailyRow[]; meta: Meta };
export type Failure = { check: string; where: string; detail: string };

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol + 1e-9;
const label = (w: WeeklyRow) => `${w.brandId} ${w.year}-W${w.week}`;

export function validate({ brands, weekly, daily, meta }: CleanData): Failure[] {
  const f: Failure[] = [];
  const fail = (check: string, where: string, detail: string) => f.push({ check, where, detail });

  for (const b of brands) {
    if (!Number.isFinite(b.targetCpaNewCustomer)) fail("brand fields", b.id, "target CPA missing");
    if (!Number.isFinite(b.managementFeeRate)) fail("brand fields", b.id, "fee rate missing");
  }

  // 1. Every number is present (orders etc. may be null only when flagged as a tracking gap).
  for (const w of weekly) {
    if (!brands.some((b) => b.id === w.brandId)) fail("known brand", label(w), "brand not in Brands tab");
    for (const k of ["spend", "impressions", "linkClicks", "metaPurchases"] as const) {
      if (typeof w[k] !== "number" || !Number.isFinite(w[k])) fail("missing value", label(w), `${k} is empty`);
    }
    for (const k of ["orders", "newCustomers", "revenue"] as const) {
      if (w[k] === null && !w.flags.includes("tracking-gap")) fail("missing value", label(w), `${k} is empty`);
    }
    if (!w.startDate || !w.endDate) fail("dates", label(w), "start or end date missing");
  }
  for (const d of daily) {
    if (!d.date) fail("dates", `${d.brandId} daily`, "date missing");
    if (d.orders === null && !(d.metaPurchases >= 0)) fail("missing value", `${d.brandId} ${d.date}`, "orders empty");
  }

  // 2. One row per brand and week.
  const seen = new Map<string, number>();
  for (const w of weekly) seen.set(label(w), (seen.get(label(w)) ?? 0) + 1);
  for (const [k, n] of seen) if (n > 1) fail("duplicate week", k, `appears ${n} times`);

  // 3. Weeks run Monday to Sunday with no gaps.
  for (const b of brands) {
    const ws = weekly.filter((w) => w.brandId === b.id && w.startDate);
    ws.forEach((w, i) => {
      if (!isMonday(w.startDate)) fail("dates", label(w), `starts ${w.startDate}, not a Monday`);
      if (w.endDate !== addDays(w.startDate, 6)) fail("dates", label(w), `ends ${w.endDate}, expected start + 6 days`);
      const next = ws[i + 1];
      if (next && next.startDate !== addDays(w.startDate, 7) && next.startDate !== w.startDate)
        fail("dates", label(w), `gap before next week (${next.startDate})`);
    });
  }

  // 4. Fee = brand's rate x spend; a different fee in the sheet must be flagged.
  for (const w of weekly) {
    const b = brands.find((x) => x.id === w.brandId);
    if (!b || !Number.isFinite(w.spend)) continue;
    if (!near(w.managementFee, round2(w.spend * b.managementFeeRate), 0.01))
      fail("fee", label(w), `fee ${w.managementFee} is not ${b.managementFeeRate} x ${w.spend}`);
    if (w.feeInSheet !== null && !near(w.feeInSheet, w.managementFee, 0.01) && !w.flags.includes("fee-underbilled"))
      fail("fee", label(w), `sheet fee ${w.feeInSheet} vs correct fee ${w.managementFee}, not flagged`);
  }

  // 5. Balance: previous balance + top-up - spend - fee = balance in the sheet.
  for (const b of brands) {
    let bal = 0;
    for (const w of weekly.filter((w) => w.brandId === b.id)) {
      bal = round2(bal + w.topUp - (w.spend || 0) - (w.managementFee || 0));
      if (w.balanceInSheet !== null && !near(bal, w.balanceInSheet, 0.03)) {
        fail("balance", label(w), `calculated ${bal} vs sheet ${w.balanceInSheet}`);
        bal = w.balanceInSheet; // continue from the sheet so one error is reported once
      }
    }
  }

  // 6. Daily rows add up to the weekly row (when the daily tab covers the week).
  const keys = ["spend", "impressions", "linkClicks", "metaPurchases", "orders", "newCustomers", "revenue"] as const;
  for (const w of weekly) {
    const days = daily.filter((d) => d.brandId === w.brandId && d.date >= w.startDate && d.date <= w.endDate);
    if (!days.length) continue;
    for (const k of keys) {
      const sum = round2(days.reduce((s, d) => s + (d[k] ?? 0), 0));
      const wk = w[k];
      if (wk === null) continue;
      if (!near(sum, wk, 0.01)) fail("daily = weekly", label(w), `${k}: daily ${sum} vs weekly ${wk}`);
    }
  }

  // 7. Zero orders while Meta reports purchases means tracking broke, not "no sales".
  for (const w of weekly) {
    if (w.orders === 0 && w.metaPurchases > 0 && !w.flags.includes("tracking-gap"))
      fail("tracking", label(w), `0 orders but ${w.metaPurchases} Meta purchases`);
  }
  for (const d of daily) {
    if (d.orders === 0 && d.metaPurchases > 0)
      fail("tracking", `${d.brandId} ${d.date} ${d.campaign}`, `0 orders but ${d.metaPurchases} Meta purchases`);
  }

  // 8. A week that ends after the last day of data must say so.
  for (const w of weekly) {
    if (w.endDate > meta.dataThrough && !w.flags.includes("partial-week"))
      fail("partial week", label(w), `ends ${w.endDate}, data only through ${meta.dataThrough}`);
  }
  return f;
}

export function loadClean(dir = path.join("data", "clean")): CleanData {
  const read = (n: string) => JSON.parse(readFileSync(path.join(dir, n), "utf8"));
  return { brands: read("brands.json"), weekly: read("weekly.json"), daily: read("daily.json"), meta: read("meta.json") };
}

function main() {
  const failures = validate(loadClean());
  if (!failures.length) {
    console.log("All checks passed.");
    return;
  }
  const byCheck = new Map<string, Failure[]>();
  for (const x of failures) byCheck.set(x.check, [...(byCheck.get(x.check) ?? []), x]);
  console.log(`${failures.length} check(s) failed:`);
  for (const [check, xs] of byCheck) {
    console.log(`\n[${check}] ${xs.length}`);
    for (const x of xs.slice(0, 12)) console.log(`  - ${x.where}: ${x.detail}`);
    if (xs.length > 12) console.log(`  ... and ${xs.length - 12} more`);
  }
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("etl", "validate.ts"))) main();
