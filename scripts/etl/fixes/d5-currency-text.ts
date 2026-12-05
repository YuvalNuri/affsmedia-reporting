import { brandIdForSheet, type Fix } from "../clean";

const TEXT_COLUMNS = new Set(["Year", "Week #", "Start Date", "End Date", "Internal comment", "Campaign", "Date"]);
const MONEY_TEXT = /^\s*-?\$?\s*-?[\d,]+(\.\d+)?\s*$/;

/**
 * D5: numbers typed as text, e.g. "$4,450.55". The spreadsheet skipped these
 * in its totals and left CPM/CPA empty. We read them as the numbers they are.
 */
export const d5CurrencyText: Fix = {
  issue: "D5",
  title: "Read numbers stored as text (e.g. \"$4,450.55\")",
  stage: "raw",
  apply(ctx) {
    for (const s of ctx.sheets) {
      if (s.kind === "brands" || s.kind === "unknown") continue;
      for (const r of s.rows) {
        for (const [h, v] of Object.entries(r.cells)) {
          if (TEXT_COLUMNS.has(h) || typeof v !== "string" || !MONEY_TEXT.test(v)) continue;
          const n = Number(v.replace(/[$,\s]/g, ""));
          if (!Number.isFinite(n)) continue;
          r.cells[h] = n;
          ctx.corrections.push({
            issue: "D5",
            brandId: brandIdForSheet(ctx, s),
            where: `${s.sheet}!${r.addr[h]}`,
            field: h,
            before: v,
            after: n,
            reason: "Number was stored as text, so the sheet left it out of totals and ratios.",
          });
        }
      }
    }
  },
};
