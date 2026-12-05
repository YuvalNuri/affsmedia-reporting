import type { Fix } from "../clean";
import { daysBetween } from "../util";
import { weekKey, weekLabel } from "./shared";

/**
 * D9: the current week isn't over. Data ends Wed 2 Dec, so week 49 has
 * 3 of 7 days. We record how many days it covers and flag it, so it is
 * shown as "week to date" and never compared with full weeks.
 */
export const d9PartialWeek: Fix = {
  issue: "D9",
  title: "Flag the current week as partial (week to date)",
  stage: "model",
  apply(ctx) {
    for (const w of ctx.weekly) {
      if (w.endDate <= ctx.meta.dataThrough) continue;
      const days = Math.max(0, Math.min(7, daysBetween(w.startDate, ctx.meta.dataThrough) + 1));
      ctx.corrections.push({
        issue: "D9",
        brandId: w.brandId,
        weekKey: weekKey(w),
        where: `${w.source} (${weekLabel(w)})`,
        field: "daysWithData",
        before: 7,
        after: days,
        reason: `Week runs to ${w.endDate} but data ends ${ctx.meta.dataThrough}: ${days} of 7 days.`,
      });
      w.daysWithData = days;
      w.flags.push("partial-week");
    }
  },
};
