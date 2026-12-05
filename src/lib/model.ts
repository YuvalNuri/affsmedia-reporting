/**
 * The cleaned data model. It stores raw, additive facts only.
 * Ratios (CPA, CPM, CTR, AOV), totals and balances are always calculated
 * in metrics.ts, never copied from the spreadsheet.
 */

export type Brand = {
  id: string; // stable slug, e.g. "peak-and-pine-coffee"
  name: string;
  vertical: string;
  market: string;
  liveSince: string; // ISO date
  targetCpaNewCustomer: number;
  managementFeeRate: number; // 0.15 = 15%
  // ---- internal only: never sent to a brand ----
  accountManager: string;
  brandContact: string;
  paymentTerms: string;
  internalNotes: string;
};

export type WeekFlag =
  | "partial-week" // the week is not over yet (data ends mid-week)
  | "tracking-gap" // orders/new customers/revenue were not recorded
  | "restated" // numbers differ from what the brand was originally sent
  | "fee-underbilled" // fee in the sheet is lower than rate x spend
  | "no-daily-data"; // there is no daily breakdown to check this week against

export type WeeklyRow = {
  brandId: string;
  year: number;
  week: number;
  startDate: string; // ISO, Monday
  endDate: string; // ISO, Sunday
  daysWithData: number; // 7, or fewer for the current week
  topUp: number;
  spend: number;
  impressions: number;
  linkClicks: number;
  metaPurchases: number;
  orders: number | null; // null = not tracked
  newCustomers: number | null;
  revenue: number | null;
  managementFee: number; // correct fee = rate x spend
  // ---- internal only ----
  source: string; // where the row came from, e.g. "INT - Nordwell weekly row 8"
  feeInSheet: number | null; // fee as written in the spreadsheet
  balanceInSheet: number | null; // balance as written in the spreadsheet
  ourCosts: number | null;
  internalComment: string | null;
  flags: WeekFlag[];
  restatedNote: string | null; // short, brand-safe explanation
};

export type DailyRow = {
  brandId: string;
  date: string; // ISO
  campaign: string;
  spend: number;
  impressions: number;
  linkClicks: number;
  metaPurchases: number;
  orders: number | null;
  newCustomers: number | null;
  revenue: number | null;
};

export type Correction = {
  issue: string; // e.g. "D4", matches docs/data-issues.md
  brandId: string | null;
  weekKey?: string; // "brandId|year|week" when the change belongs to one week
  where: string; // e.g. "INT - Nordwell weekly!G5" or "weekly 2026-W47"
  field: string;
  before: unknown;
  after: unknown;
  reason: string;
};

export type Meta = {
  today: string; // ISO
  dataThrough: string; // ISO, last day with data
  source: string;
  generatedBy: string;
};
