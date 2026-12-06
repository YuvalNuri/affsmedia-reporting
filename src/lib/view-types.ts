/**
 * The shapes sent to each screen. A brand screen gets a BrandView and
 * nothing else; every field in it is listed here on purpose.
 */
import type { AttentionItem } from "./attention";
import type { BrandStatus, CampaignSummary, Ratios, Totals } from "./metrics";
import type { Brand, WeeklyRow } from "./model";
import type { CorrectionGroup } from "./corrections";
import type { SectionKey } from "./hides/rules";

export type BrandWeek = {
  year: number;
  week: number;
  startDate: string;
  endDate: string;
  daysWithData: number;
  partial: boolean;
  topUp: number | null; // null when the balance section is hidden
  balance: number | null; // null when the balance section is hidden
  spend: number;
  managementFee: number;
  impressions: number;
  linkClicks: number;
  metaPurchases: number;
  orders: number | null;
  newCustomers: number | null;
  revenue: number | null;
  cpm: number | null;
  ctr: number | null;
  cpa: number | null;
  cpaNew: number | null;
  aov: number | null;
  trackingGap: boolean;
  restatedNote: string | null;
};

export type BrandCampaign = {
  campaign: string;
  spend: number;
  newCustomers: number;
  orders: number;
  revenue: number;
  cpaNew: number | null;
  ctr: number | null;
};

export type BrandView = {
  brand: { name: string }; // everything else about the brand is from the internal Brands tab
  asOf: { today: string; dataThrough: string };
  hidden: SectionKey[];
  totalsNote: string | null; // temporary note that totals are recalculated // sections the admin has hidden for now; their data is not in this object
  summary: {
    balance: number | null;
    dailySpendPace: number | null; // spend + fee per day
    spendThisMonth: number | null; // null without daily data (no estimates)
    currentWeek: { week: number; daysWithData: number; spend: number } | null; // the week in progress
    lastFullWeek: number | null;
    cpaNewLastFullWeek: number | null;
    newCustomersLastFullWeek: number | null;
    cpaNewLast4Weeks: number | null;
  };
  totals: {
    spend: number;
    managementFee: number;
    topUps: number | null;
    orders: number;
    newCustomers: number;
    revenue: number;
    cpa: number | null;
    cpaNew: number | null;
    aov: number | null;
    untrackedWeeks: number;
  } | null; // null when the weekly section is hidden
  weeks: BrandWeek[]; // newest first; empty when the weekly section is hidden
  campaigns: BrandCampaign[] | null; // null when there is no daily data, or when hidden
  campaignWindowDays: number;
};

export type AdminBrandCard = {
  brand: Brand;
  status: BrandStatus;
  spendThisMonth: number;
  profitLast4Weeks: number;
  attentionCount: number;
  cpaTrend: { week: number; cpaNew: number | null }[]; // last 8 full weeks, oldest first
};

export type AdminOverview = {
  asOf: { today: string; dataThrough: string };
  cards: AdminBrandCard[];
  attention: AttentionItem[];
  totals: { spendLastFullWeek: number; feeLastFullWeek: number; profitLastFullWeek: number };
};

export type AdminWeek = WeeklyRow & { balance: number; ratios: Ratios; ourProfit: number | null };

export type AdminBrandDetail = {
  asOf: { today: string; dataThrough: string };
  brand: Brand;
  status: BrandStatus;
  attention: AttentionItem[];
  weeks: AdminWeek[]; // newest first
  totals: Totals & { ratios: Ratios; ourCosts: number; ourProfit: number };
  campaigns: CampaignSummary[] | null;
  corrections: CorrectionGroup[];
  correctionCount: number;
};
