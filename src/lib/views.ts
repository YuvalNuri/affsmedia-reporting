import "server-only";
/**
 * Builds what each screen receives. The brand view is built field by field
 * from an allow-list: nothing is copied with spread, so an internal field
 * (costs, profit, notes, comments...) can only reach a brand if someone
 * adds it here on purpose, and the tests would catch that.
 */
import { allBrands, correctionsFor, dailyFor, findBrand, meta, weeksFor } from "./data";
import { attentionFor, sortAttention } from "./attention";
import { brandStatus, campaignSummary, ratios, round2, runningBalances, spendThisMonth, sum } from "./metrics";
import { groupCorrections } from "./corrections";
import type { SectionKey } from "./hides/rules";
import { TOTALS_NOTE, noteActive } from "./notices";
import type { AdminBrandDetail, AdminOverview, BrandView } from "./view-types";

const CAMPAIGN_WINDOW_DAYS = 28;
const asOf = () => ({ today: meta.today, dataThrough: meta.dataThrough });

/**
 * `hidden`: sections the admin has hidden from this brand right now
 * (see lib/hides). Their values are left out here, on the server, so they are
 * never sent to the brand's browser, not even in the page's hidden data.
 */
export function toBrandView(brandId: string, hidden: SectionKey[] = [], now = new Date()): BrandView | null {
  const b = findBrand(brandId);
  if (!b) return null;
  const hideBalance = hidden.includes("balance");
  const hideWeekly = hidden.includes("weekly");
  const hideCampaigns = hidden.includes("campaigns");
  const weeks = weeksFor(b.id);
  const daily = dailyFor(b.id);
  const balances = runningBalances(weeks);
  const status = brandStatus(b, weeks);
  const t = sum(weeks);
  const r = ratios(t);
  const last = status.lastFullWeek;

  return {
    // Only the name: target, fee %, vertical and market come from the internal
    // Brands tab, not from the brand's own sheet, so they are not sent.
    brand: { name: b.name },
    asOf: asOf(),
    hidden: [...hidden],
    summary: {
      balance: hideBalance ? null : status.balance,
      dailySpendPace: hideBalance ? null : status.dailyBurn,
      // From daily data only; without it there is no real month figure (no estimates).
      spendThisMonth: daily.length ? spendThisMonth(weeks, daily, meta) : null,
      currentWeek:
        status.currentWeek && !hideWeekly
          ? { week: status.currentWeek.week, daysWithData: status.currentWeek.daysWithData, spend: status.currentWeek.spend }
          : null,
      lastFullWeek: last ? last.week : null,
      cpaNewLastFullWeek: status.cpaNewLastFullWeek,
      newCustomersLastFullWeek: last ? last.newCustomers : null,
      cpaNewLast4Weeks: status.cpaNewLast4Weeks,
    },
    totalsNote: !hideWeekly && noteActive(TOTALS_NOTE.until, now) ? TOTALS_NOTE.text : null,
    totals: hideWeekly
      ? null
      : {
          spend: t.spend,
          managementFee: t.managementFee,
          topUps: hideBalance ? null : t.topUp,
          orders: t.orders,
          newCustomers: t.newCustomers,
          revenue: t.revenue,
          cpa: r.cpa,
          cpaNew: r.cpaNew,
          aov: r.aov,
          untrackedWeeks: t.untrackedPeriods,
        },
    weeks: (hideWeekly ? [] : weeks)
      .map((w, i) => {
        const wr = ratios(sum([w]));
        return {
          year: w.year,
          week: w.week,
          startDate: w.startDate,
          endDate: w.endDate,
          daysWithData: w.daysWithData,
          partial: w.flags.includes("partial-week"),
          topUp: hideBalance ? null : w.topUp,
          balance: hideBalance ? null : balances[i],
          spend: w.spend,
          managementFee: w.managementFee,
          impressions: w.impressions,
          linkClicks: w.linkClicks,
          metaPurchases: w.metaPurchases,
          orders: w.orders,
          newCustomers: w.newCustomers,
          revenue: w.revenue,
          cpm: wr.cpm,
          ctr: wr.ctr,
          cpa: wr.cpa,
          cpaNew: wr.cpaNew,
          aov: wr.aov,
          trackingGap: w.flags.includes("tracking-gap"),
          restatedNote: w.restatedNote,
        };
      })
      .reverse(),
    campaigns:
      daily.length && !hideCampaigns
        ? campaignSummary(daily, meta, CAMPAIGN_WINDOW_DAYS).map((c) => ({
            campaign: c.campaign,
            spend: c.totals.spend,
            newCustomers: c.totals.newCustomers,
            orders: c.totals.orders,
            revenue: c.totals.revenue,
            cpaNew: c.ratios.cpaNew,
            ctr: c.ratios.ctr,
          }))
        : null,
    campaignWindowDays: CAMPAIGN_WINDOW_DAYS,
  };
}

const profit = (fee: number, costs: number | null) => (costs === null ? null : round2(fee - costs));

export function toAdminOverview(): AdminOverview {
  const cards = allBrands().map((brand) => {
    const weeks = weeksFor(brand.id);
    const daily = dailyFor(brand.id);
    const status = brandStatus(brand, weeks);
    const items = attentionFor(brand, weeks, daily, meta, status);
    const full = weeks.filter((w) => !w.flags.includes("partial-week")).slice(-4);
    return {
      card: {
        brand,
        status,
        spendThisMonth: spendThisMonth(weeks, daily, meta),
        profitLast4Weeks: round2(full.reduce((s, w) => s + (profit(w.managementFee, w.ourCosts) ?? 0), 0)),
        attentionCount: items.filter((i) => i.severity === "red" || i.severity === "amber").length,
        cpaTrend: weeks
          .filter((w) => !w.flags.includes("partial-week"))
          .slice(-8)
          .map((w) => ({ week: w.week, cpaNew: ratios(sum([w])).cpaNew })),
      },
      items,
    };
  });
  const lastWeeks = cards.map((c) => c.card.status.lastFullWeek).filter((w) => w !== null);
  const levelRank = { red: 0, amber: 1, green: 2 };
  return {
    asOf: asOf(),
    cards: cards.map((c) => c.card).sort((a, b) => levelRank[a.status.level] - levelRank[b.status.level]),
    attention: sortAttention(cards.flatMap((c) => c.items)),
    totals: {
      spendLastFullWeek: round2(lastWeeks.reduce((s, w) => s + w.spend, 0)),
      feeLastFullWeek: round2(lastWeeks.reduce((s, w) => s + w.managementFee, 0)),
      profitLastFullWeek: round2(lastWeeks.reduce((s, w) => s + (profit(w.managementFee, w.ourCosts) ?? 0), 0)),
    },
  };
}

export function toAdminBrandDetail(brandId: string): AdminBrandDetail | null {
  const brand = findBrand(brandId);
  if (!brand) return null;
  const weeks = weeksFor(brand.id);
  const daily = dailyFor(brand.id);
  const balances = runningBalances(weeks);
  const status = brandStatus(brand, weeks);
  const t = sum(weeks);
  const ourCosts = round2(weeks.reduce((s, w) => s + (w.ourCosts ?? 0), 0));
  return {
    asOf: asOf(),
    brand,
    status,
    attention: sortAttention(attentionFor(brand, weeks, daily, meta, status)),
    weeks: weeks
      .map((w, i) => ({ ...w, balance: balances[i], ratios: ratios(sum([w])), ourProfit: profit(w.managementFee, w.ourCosts) }))
      .reverse(),
    totals: { ...t, ratios: ratios(t), ourCosts, ourProfit: round2(t.managementFee - ourCosts) },
    campaigns: daily.length ? campaignSummary(daily, meta, CAMPAIGN_WINDOW_DAYS) : null,
    corrections: groupCorrections(correctionsFor(brand.id)),
    correctionCount: correctionsFor(brand.id).length,
  };
}

export const brandIds = () => allBrands().map((b) => b.id);
