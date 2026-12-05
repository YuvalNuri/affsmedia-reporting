/**
 * Step 2 of the data pipeline: turn the raw sheets into the clean model.
 *
 *   raw sheets ──► raw fixes ──► convert to model ──► model fixes ──► data/clean
 *
 * The conversion itself is strict and never guesses: a value it can't read
 * becomes null and is reported. Every change to the data is done by a fix
 * in scripts/etl/fixes/, and every fix writes a before/after entry to
 * data/clean/corrections.json.
 *
 * Usage: npx tsx scripts/etl/clean.ts
 */
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import type { RawSheet, RawRow } from "./import";
import { slugify } from "./import";
import type { Brand, Correction, DailyRow, Meta, WeeklyRow } from "../../src/lib/model";
import { loadRawSheets, round2, strictDate, strictNumber } from "./util";
import { FIXES } from "./fixes";

export type Ctx = {
  sheets: RawSheet[];
  brands: Brand[];
  weekly: WeeklyRow[];
  daily: DailyRow[];
  corrections: Correction[];
  problems: string[]; // values the strict conversion could not read
  meta: Meta;
};

export type Fix = {
  issue: string; // matches docs/data-issues.md
  title: string;
  stage: "raw" | "model";
  apply(ctx: Ctx): void;
};

export const META: Meta = {
  today: "2026-12-03",
  dataThrough: "2026-12-02",
  source: "weekly-and-daily-reports.xlsx",
  generatedBy: "scripts/etl/clean.ts",
};

/** Tab names use short names ("Peak"); the Brands tab has full names ("Peak & Pine Coffee"). */
export function resolveBrandId(tabBrandName: string, brands: Brand[]): string {
  const t = tabBrandName.trim().toLowerCase();
  const exact = brands.filter((b) => b.name.toLowerCase() === t);
  if (exact.length === 1) return exact[0].id;
  const prefix = brands.filter((b) => b.name.toLowerCase().startsWith(t));
  if (prefix.length === 1) return prefix[0].id;
  throw new Error(`Tab brand "${tabBrandName}" matches ${prefix.length} brands in the Brands tab`);
}

/** For raw-stage fixes, which run before brands are converted. */
export function brandIdForSheet(ctx: Ctx, sheet: RawSheet): string | null {
  if (!sheet.brandName) return null;
  const brandsSheet = ctx.sheets.find((s) => s.kind === "brands");
  const names = (brandsSheet?.rows ?? []).map((r) => String(r.cells["Brand"] ?? "")).filter(Boolean);
  return resolveBrandId(sheet.brandName, names.map((name) => ({ id: slugify(name), name }) as Brand));
}

function num(ctx: Ctx, row: RawRow, header: string, sheet: string): number | null {
  const { value, problem } = strictNumber(row.cells[header] ?? null);
  if (problem) ctx.problems.push(`${sheet}!${row.addr[header]} (${header}): ${problem}`);
  return value;
}

function date(ctx: Ctx, row: RawRow, header: string, sheet: string): string | null {
  const { value, problem } = strictDate(row.cells[header] ?? null);
  if (problem) ctx.problems.push(`${sheet}!${row.addr[header]} (${header}): ${problem}`);
  return value;
}

function str(row: RawRow, header: string): string | null {
  const v = row.cells[header];
  return v === null || v === undefined || v === "" ? null : String(v);
}

export const isTotalRow = (r: RawRow) => String(r.cells["Year"] ?? "").trim().toUpperCase() === "TOTAL";

function convert(ctx: Ctx) {
  // Brands
  const brandsSheet = ctx.sheets.find((s) => s.kind === "brands");
  if (!brandsSheet) throw new Error("No Brands tab");
  for (const r of brandsSheet.rows) {
    const name = str(r, "Brand");
    if (!name) continue;
    ctx.brands.push({
      id: slugify(name),
      name,
      vertical: str(r, "Vertical") ?? "",
      market: str(r, "Market") ?? "",
      liveSince: date(ctx, r, "Live since", brandsSheet.sheet) ?? "",
      targetCpaNewCustomer: num(ctx, r, "Target CPA (new customer)", brandsSheet.sheet) ?? NaN,
      managementFeeRate: num(ctx, r, "Management fee", brandsSheet.sheet) ?? NaN,
      accountManager: str(r, "Account manager") ?? "",
      brandContact: str(r, "Brand contact") ?? "",
      paymentTerms: str(r, "Payment terms") ?? "",
      internalNotes: str(r, "Internal notes") ?? "",
    });
  }

  // Internal weekly tabs are the master copy: they have every field.
  for (const s of ctx.sheets.filter((s) => s.kind === "internal-weekly")) {
    const brandId = resolveBrandId(s.brandName!, ctx.brands);
    const brand = ctx.brands.find((b) => b.id === brandId)!;
    for (const r of s.rows) {
      if (isTotalRow(r)) continue; // totals are always calculated, never read (D3, D7)
      const spend = num(ctx, r, "Total Spend", s.sheet);
      const weekMatch = String(r.cells["Week #"] ?? "").match(/(\d+)/);
      ctx.weekly.push({
        brandId,
        year: Number(r.cells["Year"]),
        week: weekMatch ? Number(weekMatch[1]) : NaN,
        startDate: date(ctx, r, "Start Date", s.sheet) as string,
        endDate: date(ctx, r, "End Date", s.sheet) as string,
        daysWithData: 7,
        topUp: num(ctx, r, "Top-up received", s.sheet) ?? 0,
        spend: spend as number,
        impressions: num(ctx, r, "Impressions", s.sheet) as number,
        linkClicks: num(ctx, r, "Link Clicks", s.sheet) as number,
        metaPurchases: num(ctx, r, "Meta Purchases", s.sheet) as number,
        orders: num(ctx, r, "Orders", s.sheet),
        newCustomers: num(ctx, r, "New Customers", s.sheet),
        revenue: num(ctx, r, "Revenue", s.sheet),
        managementFee: spend === null ? (null as unknown as number) : round2(spend * brand.managementFeeRate),
        source: `${s.sheet} row ${r.row}`,
        feeInSheet: num(ctx, r, "Management fee", s.sheet),
        balanceInSheet: num(ctx, r, "Brand Balance", s.sheet),
        ourCosts: num(ctx, r, "Our costs", s.sheet),
        internalComment: str(r, "Internal comment"),
        flags: [],
        restatedNote: null,
      });
    }
  }

  // Daily tabs
  for (const s of ctx.sheets.filter((s) => s.kind === "daily")) {
    const brandId = resolveBrandId(s.brandName!, ctx.brands);
    for (const r of s.rows) {
      ctx.daily.push({
        brandId,
        date: date(ctx, r, "Date", s.sheet) as string,
        campaign: str(r, "Campaign") ?? "",
        spend: num(ctx, r, "Spend", s.sheet) as number,
        impressions: num(ctx, r, "Impressions", s.sheet) as number,
        linkClicks: num(ctx, r, "Link Clicks", s.sheet) as number,
        metaPurchases: num(ctx, r, "Meta Purchases", s.sheet) as number,
        orders: num(ctx, r, "Orders", s.sheet),
        newCustomers: num(ctx, r, "New Customers", s.sheet),
        revenue: num(ctx, r, "Revenue", s.sheet),
      });
    }
  }

  // Brands with no daily tab get a visible flag on every week.
  for (const w of ctx.weekly) {
    if (!ctx.daily.some((d) => d.brandId === w.brandId)) w.flags.push("no-daily-data");
  }
}

export function runPipeline(sheets: RawSheet[]): Ctx {
  const ctx: Ctx = {
    sheets: structuredClone(sheets),
    brands: [],
    weekly: [],
    daily: [],
    corrections: [],
    problems: [],
    meta: { ...META },
  };
  for (const f of FIXES.filter((f) => f.stage === "raw")) f.apply(ctx);
  convert(ctx);
  for (const f of FIXES.filter((f) => f.stage === "model")) f.apply(ctx);

  ctx.weekly.sort((a, b) => a.brandId.localeCompare(b.brandId) || (a.startDate ?? "").localeCompare(b.startDate ?? "") || a.week - b.week);
  ctx.daily.sort(
    (a, b) => a.brandId.localeCompare(b.brandId) || a.date.localeCompare(b.date) || a.campaign.localeCompare(b.campaign),
  );
  return ctx;
}

function main() {
  const ctx = runPipeline(loadRawSheets());
  const out = path.join("data", "clean");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const write = (name: string, data: unknown) =>
    writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + "\n");
  write("brands.json", ctx.brands);
  write("weekly.json", ctx.weekly);
  write("daily.json", ctx.daily);
  write("corrections.json", ctx.corrections);
  write("meta.json", ctx.meta);

  console.log(`Fixes applied: ${FIXES.length ? FIXES.map((f) => f.issue).join(", ") : "none"}`);
  console.log(`Brands ${ctx.brands.length}, weekly rows ${ctx.weekly.length}, daily rows ${ctx.daily.length}`);
  console.log(`Corrections logged: ${ctx.corrections.length}`);
  if (ctx.problems.length) {
    console.log(`Values that could not be read (${ctx.problems.length}):`);
    for (const p of ctx.problems) console.log("  - " + p);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("etl", "clean.ts"))) main();
