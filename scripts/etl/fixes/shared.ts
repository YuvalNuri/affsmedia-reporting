import type { DailyRow, WeeklyRow } from "../../../src/lib/model";
import { round2 } from "../util";

export const ADDITIVE = ["spend", "impressions", "linkClicks", "metaPurchases", "orders", "newCustomers", "revenue"] as const;
export type Additive = (typeof ADDITIVE)[number];

export function dailyForWeek(daily: DailyRow[], w: WeeklyRow): DailyRow[] {
  return daily.filter((d) => d.brandId === w.brandId && d.date >= w.startDate && d.date <= w.endDate);
}

export function sumDaily(days: DailyRow[]): Record<Additive, number> {
  const out = {} as Record<Additive, number>;
  for (const k of ADDITIVE) out[k] = round2(days.reduce((s, d) => s + (d[k] ?? 0), 0));
  return out;
}

/** How many of the additive fields of a weekly row equal the daily sums. */
export function fieldsMatchingDaily(w: WeeklyRow, sums: Record<Additive, number>): number {
  return ADDITIVE.filter((k) => w[k] !== null && Math.abs((w[k] as number) - sums[k]) <= 0.01).length;
}

export const weekKey = (w: WeeklyRow) => `${w.brandId}|${w.year}|${w.week}`;
export const weekLabel = (w: WeeklyRow) => `${w.year}-W${w.week}`;
