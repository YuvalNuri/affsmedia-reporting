/**
 * Turns the raw correction log (one entry per changed cell) into a short,
 * readable list for the admin: one group per kind of problem, in plain words,
 * with the weeks it touched and a before/after table.
 * Wording is generic (no brand or week is written in), so it works for any brand.
 */
import type { Correction } from "./model";
import { money, num, shortDate } from "./format";

export type CorrectionChange = { what: string; before: string; after: string };
export type CorrectionGroup = {
  issue: string;
  title: string;
  explanation: string;
  brandSees: string | null; // what the brand portal shows because of it, if anything
  highlight: string | null; // a money/impact line worth seeing at a glance
  weeks: string[]; // e.g. ["W44", "W47"]
  cellCount: number;
  changes: CorrectionChange[];
  moreChanges: number;
};

const TEXT: Record<string, { title: string; explanation: string; brandSees: string | null }> = {
  D4: {
    title: "A day was missing from a week",
    explanation: "The weekly row left out one day that is in the daily data. We rebuilt the week from the daily data.",
    brandSees: "Corrected numbers with an “Updated figures” note.",
  },
  D1: {
    title: "A week appeared twice",
    explanation: "The internal sheet had two rows for the same week with different results. We kept the one that matches the daily data.",
    brandSees: null,
  },
  D2: {
    title: "The brand was sent different numbers",
    explanation: "The brand’s own sheet showed numbers that differ from the corrected ones (because of the fixes above).",
    brandSees: "Corrected numbers with an “Updated figures” note on these weeks.",
  },
  D6: {
    title: "Orders were not tracked",
    explanation:
      "Orders were recorded as 0 while Meta still counted purchases, so tracking broke. We show “not tracked” instead of 0 and leave the week out of cost per customer.",
    brandSees: "“Not tracked” instead of 0.",
  },
  D5: {
    title: "Spend was typed as text",
    explanation: "Some spend cells were typed as text (with $ and commas), so the sheet’s totals skipped them. We read them as numbers.",
    brandSees: null,
  },
  D9: {
    title: "The current week isn’t over",
    explanation: "This week only has data for some of its days. It is labelled “week to date” and not compared with full weeks.",
    brandSees: "“Week to date” label.",
  },
  D8: {
    title: "Dates were typed as text",
    explanation: "Dates were typed as US-style text (month/day/year) instead of real dates. We converted them.",
    brandSees: null,
  },
};
const ORDER = Object.keys(TEXT);

const LABEL: Record<string, string> = {
  spend: "Spend",
  "Total Spend": "Spend",
  managementFee: "Fee",
  impressions: "Impressions",
  linkClicks: "Link clicks",
  metaPurchases: "Meta purchases",
  orders: "Orders",
  newCustomers: "New customers",
  revenue: "Revenue",
  daysWithData: "Days with data",
};
const MONEY = new Set(["spend", "Total Spend", "managementFee", "revenue"]);
const MAX_ROWS = 8;

const label = (field: string) =>
  field
    .split(", ")
    .map((f) => LABEL[f] ?? f)
    .join(", ");

function show(field: string, v: unknown): string {
  if (v === null) return "not tracked";
  if (typeof v === "number") {
    if (field === "daysWithData") return `${v} of 7`;
    return MONEY.has(field) ? money(v) : num(v);
  }
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${shortDate(v)} ${v.slice(0, 4)}`;
    if (v === "removed") return "removed";
    return `“${v}” (text)`;
  }
  if (v && typeof v === "object")
    return Object.entries(v)
      .map(([k, x]) => `${label(k)} ${show(k, x)}`)
      .join(", ");
  return String(v);
}

const weekOf = (c: Correction) => (c.weekKey ? `W${c.weekKey.split("|")[2]}` : null);

function changesFor(c: Correction): CorrectionChange[] {
  const w = weekOf(c);
  const prefix = w ? `${w} · ` : "";
  // One entry that changed several fields: one row per field.
  if (c.before && typeof c.before === "object" && c.after && typeof c.after === "object")
    return Object.keys(c.before as object).map((k) => ({
      what: prefix + label(k),
      before: show(k, (c.before as Record<string, unknown>)[k]),
      after: show(k, (c.after as Record<string, unknown>)[k]),
    }));
  if (c.after === "removed") return [{ what: `${prefix}duplicate row`, before: show(c.field, c.before), after: "removed" }];
  const where = w ? "" : ` (${c.where.split("!")[1] ?? c.where})`;
  const daily = c.where.startsWith("Daily") ? " (daily rows)" : "";
  return [{ what: prefix + label(c.field) + daily + where, before: show(c.field, c.before), after: show(c.field, c.after) }];
}

export function groupCorrections(list: Correction[]): CorrectionGroup[] {
  const byIssue = new Map<string, Correction[]>();
  for (const c of list) byIssue.set(c.issue, [...(byIssue.get(c.issue) ?? []), c]);
  const rank = (i: string) => (ORDER.includes(i) ? ORDER.indexOf(i) : ORDER.length);

  return [...byIssue.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([issue, items]) => {
      const t = TEXT[issue] ?? { title: `Data fix ${issue}`, explanation: items[0].reason, brandSees: null };
      const all = items.flatMap(changesFor);
      const fee = items.find((c) => c.field === "managementFee" && typeof c.before === "number" && typeof c.after === "number");
      const feeDiff = fee ? (fee.after as number) - (fee.before as number) : 0;
      return {
        issue,
        title: t.title,
        explanation: t.explanation,
        brandSees: t.brandSees,
        highlight:
          feeDiff > 0.005 ? `Our fee was under-billed by ${money(feeDiff)} for ${weekOf(fee!) ?? "this week"}.` : null,
        weeks: [...new Set(items.map(weekOf).filter((w): w is string => w !== null))].sort(
          (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
        ),
        cellCount: items.length,
        changes: all.slice(0, MAX_ROWS),
        moreChanges: Math.max(0, all.length - MAX_ROWS),
      };
    });
}
