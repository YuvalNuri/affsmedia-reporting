/**
 * All calculations live here. The data stores raw numbers only; every ratio,
 * total, balance and status is calculated from them, the same way everywhere.
 *
 * Ratios are weighted (total ÷ total), never an average of weekly ratios.
 * Weeks without order tracking are left out of order-based ratios.
 */
import type { Brand, DailyRow, Meta, WeeklyRow } from "./model";

export const round2 = (n: number) => Math.round(n * 100) / 100;
const div = (a: number, b: number) => (b > 0 ? a / b : null);

export type Totals = {
  spend: number;
  impressions: number;
  linkClicks: number;
  metaPurchases: number;
  managementFee: number;
  topUp: number;
  // Only weeks/days where orders were tracked:
  trackedSpend: number;
  orders: number;
  newCustomers: number;
  revenue: number;
  untrackedPeriods: number;
};

export type Ratios = {
  cpm: number | null;
  ctr: number | null;
  cpa: number | null; // spend per order
  cpaNew: number | null; // spend per new customer
  aov: number | null;
  roas: number | null; // revenue per $ of spend
};

type Row = Pick<WeeklyRow, "spend" | "impressions" | "linkClicks" | "metaPurchases" | "orders" | "newCustomers" | "revenue"> &
  Partial<Pick<WeeklyRow, "managementFee" | "topUp">>;

export function sum(rows: Row[]): Totals {
  const t: Totals = {
    spend: 0, impressions: 0, linkClicks: 0, metaPurchases: 0, managementFee: 0, topUp: 0,
    trackedSpend: 0, orders: 0, newCustomers: 0, revenue: 0, untrackedPeriods: 0,
  };
  for (const r of rows) {
    t.spend += r.spend;
    t.impressions += r.impressions;
    t.linkClicks += r.linkClicks;
    t.metaPurchases += r.metaPurchases;
    t.managementFee += r.managementFee ?? 0;
    t.topUp += r.topUp ?? 0;
    if (r.orders === null || r.newCustomers === null || r.revenue === null) {
      t.untrackedPeriods++;
      continue;
    }
    t.trackedSpend += r.spend;
    t.orders += r.orders;
    t.newCustomers += r.newCustomers;
    t.revenue += r.revenue;
  }
  for (const k of Object.keys(t) as (keyof Totals)[]) t[k] = round2(t[k]);
  return t;
}

export function ratios(t: Totals): Ratios {
  return {
    cpm: div(t.spend * 1000, t.impressions),
    ctr: div(t.linkClicks, t.impressions),
    cpa: div(t.trackedSpend, t.orders),
    cpaNew: div(t.trackedSpend, t.newCustomers),
    aov: div(t.revenue, t.orders),
    roas: div(t.revenue, t.trackedSpend),
  };
}

/**
 * Balance after each week: previous + top-up − spend − fee, starting at 0.
 * When the sheet's own balance agrees within a few cents (its rounding), the
 * sheet's figure is used, so brands see the same balance they were sent.
 */
export function runningBalances(weeks: Pick<WeeklyRow, "topUp" | "spend" | "managementFee" | "balanceInSheet">[]): number[] {
  let bal = 0;
  return weeks.map((w) => {
    bal = round2(bal + w.topUp - w.spend - w.managementFee);
    if (w.balanceInSheet !== null && Math.abs(w.balanceInSheet - bal) <= 0.05) bal = w.balanceInSheet;
    return bal;
  });
}

export type CpaStatus = "good" | "watch" | "bad" | "unknown";
export type Level = "red" | "amber" | "green";

export type BrandStatus = {
  brandId: string;
  balance: number;
  lastFullWeek: WeeklyRow | null;
  currentWeek: WeeklyRow | null; // partial week, if any
  cpaNewLastFullWeek: number | null;
  cpaNewLast4Weeks: number | null;
  cpaNewTrend: { week: number; cpaNew: number | null; spend: number }[]; // full weeks, oldest first
  cpaStatus: CpaStatus;
  weeksOverTarget: number; // consecutive full weeks above target, counting back from the last one
  dailyBurn: number; // spend + fee per day, recent pace
  runwayDays: number | null; // null when balance is already negative
  spendChangeVsFourWeeksAgo: number | null; // last full week vs 4 weeks before it
  level: Level;
  reasons: string[];
};

/** Recent pace: last full week plus the days so far this week. */
export function dailyBurn(brand: Brand, weeks: WeeklyRow[]): number {
  const full = weeks.filter((w) => !w.flags.includes("partial-week"));
  const last = full.at(-1);
  const partial = weeks.find((w) => w.flags.includes("partial-week"));
  // Spend plus the fee actually charged in those weeks (not a fee rate).
  const cost = [last, partial].reduce((s, w) => s + (w ? w.spend + w.managementFee : 0), 0);
  const days = (last ? 7 : 0) + (partial?.daysWithData ?? 0);
  return days ? round2(cost / days) : 0;
}

export function cpaStatusFor(cpaNew: number | null, target: number): CpaStatus {
  if (cpaNew === null) return "unknown";
  if (cpaNew <= target) return "good";
  if (cpaNew <= target * 1.15) return "watch";
  return "bad";
}

export function brandStatus(brand: Brand, weeks: WeeklyRow[]): BrandStatus {
  const balances = runningBalances(weeks);
  const balance = balances.at(-1) ?? 0;
  const full = weeks.filter((w) => !w.flags.includes("partial-week"));
  const tracked = full.filter((w) => !w.flags.includes("tracking-gap"));
  const lastFullWeek = full.at(-1) ?? null;
  const currentWeek = weeks.find((w) => w.flags.includes("partial-week")) ?? null;
  const lastTracked = tracked.at(-1);
  const cpaNewLastFullWeek = lastTracked ? ratios(sum([lastTracked])).cpaNew : null;
  const cpaNewLast4Weeks = ratios(sum(full.slice(-4))).cpaNew;

  let weeksOverTarget = 0;
  for (const w of [...tracked].reverse()) {
    const c = ratios(sum([w])).cpaNew;
    if (c !== null && c > brand.targetCpaNewCustomer) weeksOverTarget++;
    else break;
  }

  const burn = dailyBurn(brand, weeks);
  const runwayDays = balance <= 0 ? null : burn > 0 ? Math.floor((balance / burn) * 10) / 10 : null;
  const before = full.at(-5);
  const spendChangeVsFourWeeksAgo = lastFullWeek && before ? div(lastFullWeek.spend - before.spend, before.spend) : null;

  const cpaStatus = cpaStatusFor(cpaNewLastFullWeek, brand.targetCpaNewCustomer);
  const reasons: string[] = [];
  let level: Level = "green";
  const raise = (l: Level, why: string) => {
    reasons.push(why);
    if (l === "red" || (l === "amber" && level === "green")) level = l;
  };
  if (balance < 0) raise("red", "Balance is negative");
  else if (runwayDays !== null && runwayDays < 7) raise("red", `Budget runs out in ~${runwayDays} days`);
  else if (runwayDays !== null && runwayDays < 14) raise("amber", `Budget runs out in ~${runwayDays} days`);
  if (cpaStatus === "bad") raise("red", "CPA (new customer) well above target");
  if (cpaStatus === "watch") raise("amber", "CPA (new customer) just above target");

  return {
    brandId: brand.id,
    balance,
    lastFullWeek,
    currentWeek,
    cpaNewLastFullWeek,
    cpaNewLast4Weeks,
    cpaNewTrend: full.map((w) => ({ week: w.week, cpaNew: ratios(sum([w])).cpaNew, spend: w.spend })),
    cpaStatus,
    weeksOverTarget,
    dailyBurn: burn,
    runwayDays,
    spendChangeVsFourWeeksAgo,
    level,
    reasons,
  };
}

export type CampaignSummary = { campaign: string; totals: Totals; ratios: Ratios; spendShare: number };

/** Per-campaign results over the last `days` days of data (tracked days only for order ratios). */
export function campaignSummary(daily: DailyRow[], meta: Meta, days = 28): CampaignSummary[] {
  const from = new Date(Date.parse(meta.dataThrough) - (days - 1) * 86400000).toISOString().slice(0, 10);
  const recent = daily.filter((d) => d.date >= from && d.date <= meta.dataThrough);
  const names = [...new Set(recent.map((d) => d.campaign))].sort();
  const all = sum(recent).spend;
  return names
    .map((campaign) => {
      const totals = sum(recent.filter((d) => d.campaign === campaign));
      return { campaign, totals, ratios: ratios(totals), spendShare: all ? totals.spend / all : 0 };
    })
    .sort((a, b) => b.totals.spend - a.totals.spend);
}

/** Spend in the calendar month of `today`, from daily data when present, else from weeks (pro rata). */
export function spendThisMonth(weeks: WeeklyRow[], daily: DailyRow[], meta: Meta): number {
  const month = meta.today.slice(0, 7);
  if (daily.length) return round2(sum(daily.filter((d) => d.date.startsWith(month))).spend);
  let s = 0;
  for (const w of weeks) {
    for (let i = 0; i < w.daysWithData; i++) {
      const d = new Date(Date.parse(w.startDate) + i * 86400000).toISOString().slice(0, 10);
      if (d.startsWith(month)) s += w.spend / w.daysWithData;
    }
  }
  return round2(s);
}
