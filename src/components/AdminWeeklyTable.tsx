/**
 * The internal weekly report for the admin. Two views:
 *  - main columns (default): what matters day to day
 *  - all columns: every column of the INT sheet, in the sheet's order
 * The switch is a plain link (?columns=all), so it needs no JavaScript.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import type { AdminWeek } from "@/lib/view-types";
import type { WeekFlag } from "@/lib/model";
import { money, money0, num, pct, shortDate } from "@/lib/format";
import { Tag } from "./ui";

const FLAG_LABEL: Record<WeekFlag, { text: string; tone: "warn" | "info" | "neutral" }> = {
  "partial-week": { text: "week to date", tone: "info" },
  "tracking-gap": { text: "not tracked", tone: "warn" },
  restated: { text: "restated", tone: "info" },
  "fee-underbilled": { text: "fee under-billed", tone: "warn" },
  "no-daily-data": { text: "no daily data", tone: "neutral" },
};

const nt = <Tag tone="warn">n/t</Tag>;

type Col = { head: string; main: boolean; cell: (w: AdminWeek, target: number) => ReactNode; cls?: (w: AdminWeek, target: number) => string };

// In the INT sheet's column order.
const COLS: Col[] = [
  { head: "Top-up", main: true, cell: (w) => (w.topUp ? money0(w.topUp) : "") },
  { head: "Balance", main: true, cell: (w) => money(w.balance), cls: (w) => (w.balance < 0 ? "text-critical-text font-medium" : "") },
  { head: "Spend", main: true, cell: (w) => money(w.spend) },
  { head: "Impressions", main: false, cell: (w) => num(w.impressions) },
  { head: "Link clicks", main: false, cell: (w) => num(w.linkClicks) },
  { head: "CPM", main: false, cell: (w) => money(w.ratios.cpm) },
  { head: "CTR", main: true, cell: (w) => pct(w.ratios.ctr, 2) },
  { head: "Meta purch.", main: false, cell: (w) => num(w.metaPurchases) },
  { head: "Orders", main: true, cell: (w) => (w.orders === null ? nt : num(w.orders)) },
  { head: "New cust.", main: true, cell: (w) => (w.newCustomers === null ? nt : num(w.newCustomers)) },
  { head: "Revenue", main: true, cell: (w) => (w.revenue === null ? nt : money0(w.revenue)) },
  { head: "CPA (all)", main: false, cell: (w) => money(w.ratios.cpa) },
  {
    head: "CPA new",
    main: true,
    cell: (w) => money(w.ratios.cpaNew),
    cls: (w, t) => `font-medium ${w.ratios.cpaNew !== null && w.ratios.cpaNew > t ? "text-critical-text" : ""}`,
  },
  { head: "AOV", main: false, cell: (w) => money(w.ratios.aov) },
  {
    head: "Fee",
    main: true,
    cell: (w) => (
      <>
        {money(w.managementFee)}
        {w.flags.includes("fee-underbilled") && <div className="text-xs text-warning-text">sheet {money(w.feeInSheet)}</div>}
      </>
    ),
  },
  { head: "Our costs", main: true, cell: (w) => money0(w.ourCosts) },
  { head: "Our profit", main: true, cell: (w) => money0(w.ourProfit), cls: (w) => (w.ourProfit !== null && w.ourProfit < 0 ? "text-critical-text" : "") },
];

export function AdminWeeklyTable({ weeks, target, full, href }: { weeks: AdminWeek[]; target: number; full: boolean; href: string }) {
  const cols = COLS.filter((c) => full || c.main);
  const tab = (on: boolean) => `rounded-md px-3 py-1 ${on ? "bg-brand text-white" : "text-muted hover:text-brand"}`;
  return (
    <div id="weekly">
      <div className="mb-3 inline-flex rounded-lg border border-line p-0.5 text-sm" role="group" aria-label="Columns">
        <Link href={`${href}#weekly`} scroll={false} className={tab(!full)} aria-current={!full}>
          Main columns
        </Link>
        <Link href={`${href}?columns=all#weekly`} scroll={false} className={tab(full)} aria-current={full}>
          All columns (as in the INT sheet)
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="text-xs text-muted">
            <tr className="border-b border-line">
              <th className="py-2 pr-3 text-left">Week</th>
              {cols.map((c) => (
                <th key={c.head} className="px-2 whitespace-nowrap">
                  {c.head}
                </th>
              ))}
              <th className="pl-3 text-left">Flags / comment</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={`${w.year}-${w.week}`} className="border-b border-line/60 align-top">
                <td className="py-2 pr-3 text-left whitespace-nowrap">
                  <div className="font-medium">
                    W{w.week} {full && <span className="font-normal text-muted">{w.year}</span>}
                  </div>
                  <div className="text-xs text-muted">
                    {shortDate(w.startDate)} – {shortDate(w.endDate)}
                  </div>
                </td>
                {cols.map((c) => (
                  <td key={c.head} className={`px-2 ${c.cls?.(w, target) ?? ""}`}>
                    {c.cell(w, target)}
                  </td>
                ))}
                <td className="max-w-xs pl-3 text-left">
                  <div className="flex flex-wrap gap-1">
                    {w.flags.map((f) => (
                      <Tag key={f} tone={FLAG_LABEL[f].tone}>
                        {FLAG_LABEL[f].text}
                      </Tag>
                    ))}
                  </div>
                  {w.internalComment && <div className="mt-1 text-xs text-muted">“{w.internalComment}”</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
