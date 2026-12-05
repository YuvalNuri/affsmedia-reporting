import type { Fix } from "../clean";
import { dailyForWeek, weekKey, weekLabel } from "./shared";

/**
 * D6: a week with 0 orders while Meta reports normal purchases means order
 * tracking broke (Lumera moved to a new checkout page in week 45). Sales did
 * not drop to zero, so 0 is wrong: we store "not tracked" (null) instead.
 * Calculations then leave these weeks out instead of counting zero sales.
 */
export const d6TrackingGap: Fix = {
  issue: "D6",
  title: "Mark weeks with 0 orders but normal Meta purchases as 'not tracked'",
  stage: "model",
  apply(ctx) {
    for (const w of ctx.weekly) {
      if (!(w.orders === 0 && w.metaPurchases > 0)) continue;
      for (const k of ["orders", "newCustomers", "revenue"] as const) {
        ctx.corrections.push({
          issue: "D6",
          brandId: w.brandId,
          weekKey: weekKey(w),
          where: `${w.source} (${weekLabel(w)})`,
          field: k,
          before: w[k],
          after: null,
          reason:
            `0 ${k} while Meta reported ${w.metaPurchases} purchases` +
            (w.internalComment ? ` (internal comment: "${w.internalComment}")` : "") +
            ". Tracking broke; the real number is unknown, not zero.",
        });
        w[k] = null;
      }
      w.flags.push("tracking-gap");

      const days = dailyForWeek(ctx.daily, w);
      for (const d of days) {
        if (d.orders !== 0) continue;
        d.orders = null;
        d.newCustomers = null;
        d.revenue = null;
      }
      if (days.length) {
        ctx.corrections.push({
          issue: "D6",
          brandId: w.brandId,
          weekKey: weekKey(w),
          where: `Daily tab, ${w.startDate} to ${w.endDate}`,
          field: "orders, newCustomers, revenue",
          before: 0,
          after: null,
          reason: `Same tracking gap in the ${days.length} daily rows of ${weekLabel(w)}.`,
        });
      }
    }
  },
};
