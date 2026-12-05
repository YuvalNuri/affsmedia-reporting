import { brandIdForSheet, type Fix } from "../clean";
import type { WeeklyRow } from "../../../src/lib/model";
import { weekKey, weekLabel } from "./shared";

/** Brand-tab column → clean field, for everything a brand was sent. */
const BRAND_FIELDS: [string, keyof WeeklyRow][] = [
  ["Top-up received", "topUp"],
  ["Total Spend", "spend"],
  ["Impressions", "impressions"],
  ["Link Clicks", "linkClicks"],
  ["Meta Purchases", "metaPurchases"],
  ["Orders", "orders"],
  ["New Customers", "newCustomers"],
  ["Revenue", "revenue"],
  ["Management fee", "managementFee"],
];

/** Short explanations the brand can read. No internal details. */
const NOTES: Record<string, string> = {
  D1: "Conversion figures corrected: an earlier version of this week was sent by mistake.",
  D4: "Corrected: the original report was missing one day of this week. Spend, results and fee now cover every day.",
  D6: "Orders, new customers and revenue were not recorded this week because of a tracking outage, so they show as 'not tracked' instead of 0.",
};

/**
 * D2: after all fixes, compare every week with what the brand was actually
 * sent (the BRAND tab). Any difference marks the week "restated" with a short,
 * brand-safe note, so a brand is never surprised by a number that changed.
 */
export const d2RestatedWeeks: Fix = {
  issue: "D2",
  title: "Mark weeks that differ from what the brand was sent as 'restated'",
  stage: "model",
  apply(ctx) {
    for (const s of ctx.sheets.filter((s) => s.kind === "brand-weekly")) {
      const brandId = brandIdForSheet(ctx, s);
      for (const r of s.rows) {
        const m = String(r.cells["Week #"] ?? "").match(/(\d+)/);
        if (!m) continue; // TOTAL row
        const w = ctx.weekly.find(
          (x) => x.brandId === brandId && x.week === Number(m[1]) && x.year === Number(r.cells["Year"]),
        );
        if (!w) continue;
        const changes = BRAND_FIELDS.filter(([h, k]) => {
          const sent = r.cells[h] ?? (k === "topUp" ? 0 : null);
          const now = w[k] as number | null;
          if (sent === null || now === null) return sent !== now;
          return typeof sent !== "number" || Math.abs(sent - now) > 0.01;
        });
        if (!changes.length) continue;

        const causes = [...new Set(ctx.corrections.filter((c) => c.weekKey === weekKey(w)).map((c) => c.issue))];
        w.flags.push("restated");
        w.restatedNote =
          causes.filter((c) => NOTES[c]).map((c) => NOTES[c]).join(" ") || "Figures corrected after a data check.";
        ctx.corrections.push({
          issue: "D2",
          brandId: w.brandId,
          weekKey: weekKey(w),
          where: `${s.sheet} row ${r.row} (${weekLabel(w)})`,
          field: changes.map(([, k]) => k).join(", "),
          before: Object.fromEntries(changes.map(([h, k]) => [k, r.cells[h] ?? null])),
          after: Object.fromEntries(changes.map(([, k]) => [k, w[k]])),
          reason: `The brand was sent different numbers for this week (causes: ${causes.join(", ") || "unknown"}). Shown to the brand as restated.`,
        });
      }
    }
  },
};
