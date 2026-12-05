/**
 * "Needs attention today": rules that turn the numbers into a short to-do list.
 * Every rule works for any brand; nothing here is written for a specific brand.
 */
import type { Brand, DailyRow, Meta, WeeklyRow } from "./model";
import { brandStatus, campaignSummary, type BrandStatus } from "./metrics";
import { money, pct } from "./format";

export type Severity = "red" | "amber" | "opportunity" | "info";
export type AttentionItem = {
  id: string;
  severity: Severity;
  brandId: string;
  brandName: string;
  category: "money" | "performance" | "billing" | "data" | "growth";
  title: string;
  detail: string;
  action: string;
  showInternalNote: boolean;
};

const ORDER: Severity[] = ["red", "amber", "opportunity", "info"];

export function attentionFor(
  brand: Brand,
  weeks: WeeklyRow[],
  daily: DailyRow[],
  meta: Meta,
  status: BrandStatus = brandStatus(brand, weeks),
): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (x: Omit<AttentionItem, "id" | "brandId" | "brandName">, key: string) =>
    items.push({ ...x, id: `${brand.id}:${key}`, brandId: brand.id, brandName: brand.name });
  const target = brand.targetCpaNewCustomer;
  const lastTopUp = [...weeks].reverse().find((w) => w.topUp > 0);
  const topUpText = lastTopUp ? `Last top-up ${money(lastTopUp.topUp)} in week ${lastTopUp.week}.` : "No top-up on record.";

  // Money
  if (status.balance < 0) {
    add(
      {
        severity: "red",
        category: "money",
        title: `Balance is ${money(status.balance)}: we are spending on credit`,
        detail: `Spending ~${money(status.dailyBurn)}/day including fee. ${topUpText}`,
        action: "Chase the top-up today, and decide whether to cap spend until it arrives.",
        showInternalNote: true,
      },
      "negative-balance",
    );
  } else if (status.runwayDays !== null && status.runwayDays < 14) {
    add(
      {
        severity: status.runwayDays < 7 ? "red" : "amber",
        category: "money",
        title: `Budget runs out in ~${status.runwayDays} days`,
        detail: `Balance ${money(status.balance)}, spending ~${money(status.dailyBurn)}/day including fee. ${topUpText}`,
        action: "Ask the brand for a top-up today.",
        showInternalNote: true,
      },
      "runway",
    );
  }

  // Performance against target
  const c = status.cpaNewLastFullWeek;
  if (c !== null && (status.cpaStatus === "bad" || status.cpaStatus === "watch")) {
    const spendTrend =
      status.spendChangeVsFourWeeksAgo !== null
        ? ` Weekly spend is ${status.spendChangeVsFourWeeksAgo >= 0 ? "up" : "down"} ${pct(Math.abs(status.spendChangeVsFourWeeksAgo))} vs 4 weeks earlier.`
        : "";
    add(
      {
        severity: status.cpaStatus === "bad" ? "red" : "amber",
        category: "performance",
        title: `CPA (new customer) ${money(c)} vs ${money(target)} target`,
        detail: `Week ${status.lastFullWeek?.week}. ${
          status.weeksOverTarget > 1
            ? `Above target ${status.weeksOverTarget} full weeks in a row.`
            : `First full week above target (4-week CPA ${money(status.cpaNewLast4Weeks)}).`
        }${spendTrend}`,
        action:
          status.cpaStatus === "bad"
            ? "Review before adding budget: cut weak campaigns, or agree a new target with the brand."
            : "Watch this week; check the weakest campaign.",
        showInternalNote: status.cpaStatus === "bad",
      },
      "cpa",
    );
  }

  // Growth opportunity: well under target with money in the account
  if (c !== null && c <= target * 0.8 && status.runwayDays !== null && status.runwayDays >= 14) {
    add(
      {
        severity: "opportunity",
        category: "growth",
        title: `Room to grow: CPA ${money(c)} vs ${money(target)} target`,
        detail: `Balance ${money(status.balance)} (~${Math.floor(status.runwayDays)} days at the current pace).`,
        action: "Propose a bigger budget to the brand.",
        showInternalNote: true,
      },
      "grow",
    );
  }

  // Campaigns: an expensive campaign that takes a real share of spend
  if (daily.length) {
    const camps = campaignSummary(daily, meta);
    const best = [...camps].filter((x) => x.ratios.cpaNew !== null).sort((a, b) => a.ratios.cpaNew! - b.ratios.cpaNew!)[0];
    for (const x of camps) {
      if (x.ratios.cpaNew === null || x.ratios.cpaNew <= target * 1.5 || x.spendShare < 0.15 || x === best) continue;
      add(
        {
          severity: "amber",
          category: "performance",
          title: `Campaign "${x.campaign}": ${money(x.ratios.cpaNew)} per new customer`,
          detail: `Last 28 days: ${pct(x.spendShare)} of spend, target ${money(target)}. Best campaign "${best.campaign}" is at ${money(best.ratios.cpaNew!)}.`,
          action: `Shift budget from "${x.campaign}" to "${best.campaign}".`,
          showInternalNote: false,
        },
        `campaign:${x.campaign}`,
      );
    }
  }

  // Billing and data
  for (const w of weeks.filter((w) => w.flags.includes("fee-underbilled"))) {
    const diff = w.managementFee - (w.feeInSheet ?? 0);
    add(
      {
        severity: "amber",
        category: "billing",
        title: `Fee under-billed by ${money(diff)} in week ${w.week}`,
        detail: `Fee in the sheet ${money(w.feeInSheet ?? 0)}, correct fee ${money(w.managementFee)} (${pct(brand.managementFeeRate)} of ${money(w.spend)}).`,
        action: "Finance: correct the fee for this week.",
        showInternalNote: false,
      },
      `fee:${w.week}`,
    );
  }
  const restated = weeks.filter((w) => w.flags.includes("restated"));
  if (restated.length) {
    add(
      {
        severity: "info",
        category: "data",
        title: `Restated in the brand report: week ${restated.map((w) => w.week).join(", ")}`,
        detail: "The brand now sees corrected numbers with a short note.",
        action: "Mention the correction in the next brand update.",
        showInternalNote: false,
      },
      "restated",
    );
  }
  for (const w of weeks.filter((w) => w.flags.includes("tracking-gap"))) {
    add(
      {
        severity: "info",
        category: "data",
        title: `Orders not tracked in week ${w.week}`,
        detail: `Meta reported ${w.metaPurchases} purchases, but no orders were recorded${w.internalComment ? ` ("${w.internalComment}")` : ""}.`,
        action: "Ask the brand for the real order count for that week, if they can export it.",
        showInternalNote: false,
      },
      `tracking:${w.week}`,
    );
  }
  return items;
}

export function sortAttention(items: AttentionItem[]): AttentionItem[] {
  return [...items].sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
}
