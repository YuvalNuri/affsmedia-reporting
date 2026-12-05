import type { Fix } from "../clean";
import { addDays, round2 } from "../util";
import { ADDITIVE, dailyForWeek, sumDaily, weekKey, weekLabel } from "./shared";

/**
 * D4: a weekly row that doesn't add up to its daily rows (Nordwell week 47
 * left out Sunday 22 Nov). When the daily tab has every day of the week,
 * the daily tab is the more detailed source, so the week is rebuilt from it.
 * The fee is recalculated; if the sheet billed less, the week is flagged.
 */
export const d4RebuildFromDaily: Fix = {
  issue: "D4",
  title: "Rebuild weeks from the daily tab when they don't add up",
  stage: "model",
  apply(ctx) {
    for (const w of ctx.weekly) {
      const days = dailyForWeek(ctx.daily, w);
      if (!days.length) continue;
      // Every day from Monday to the last day with data must be present.
      const lastDay = w.endDate < ctx.meta.dataThrough ? w.endDate : ctx.meta.dataThrough;
      const expected: string[] = [];
      for (let d = w.startDate; d <= lastDay; d = addDays(d, 1)) expected.push(d);
      const have = new Set(days.map((d) => d.date));
      if (!expected.every((d) => have.has(d))) continue;

      const sums = sumDaily(days);
      const changed = ADDITIVE.filter((k) => w[k] !== null && Math.abs((w[k] as number) - sums[k]) > 0.01);
      if (!changed.length) continue;

      // Which days are missing from the weekly row? Find days whose spend equals the gap.
      const gap = round2(sums.spend - w.spend);
      const missingDays = expected.filter(
        (d) => Math.abs(round2(days.filter((x) => x.date === d).reduce((s, x) => s + x.spend, 0)) - gap) <= 0.01,
      );
      const why = missingDays.length
        ? `The weekly row leaves out ${missingDays.join(", ")} (spend ${gap}); rebuilt from the daily tab.`
        : `The weekly row doesn't match the sum of its daily rows; rebuilt from the daily tab.`;

      for (const k of changed) {
        ctx.corrections.push({
          issue: "D4",
          brandId: w.brandId,
          weekKey: weekKey(w),
          where: `${w.source} (${weekLabel(w)})`,
          field: k,
          before: w[k],
          after: sums[k],
          reason: why,
        });
        (w as Record<string, unknown>)[k] = sums[k];
      }

      const brand = ctx.brands.find((b) => b.id === w.brandId)!;
      const oldFee = w.managementFee;
      w.managementFee = round2(w.spend * brand.managementFeeRate);
      if (w.managementFee !== oldFee) {
        ctx.corrections.push({
          issue: "D4",
          brandId: w.brandId,
          weekKey: weekKey(w),
          where: `${w.source} (${weekLabel(w)})`,
          field: "managementFee",
          before: w.feeInSheet,
          after: w.managementFee,
          reason: `Fee recalculated on the full spend (${brand.managementFeeRate * 100}%).`,
        });
      }
      if (w.feeInSheet !== null && w.managementFee - w.feeInSheet > 0.01 && !w.flags.includes("fee-underbilled")) {
        w.flags.push("fee-underbilled");
      }
    }
  },
};
