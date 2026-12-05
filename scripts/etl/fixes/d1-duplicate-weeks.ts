import type { Fix } from "../clean";
import type { WeeklyRow } from "../../../src/lib/model";
import { ADDITIVE, dailyForWeek, fieldsMatchingDaily, sumDaily, weekKey, weekLabel } from "./shared";

/**
 * D1: the same week entered twice with different numbers.
 * Keep the copy that agrees with the daily tab (the more detailed source).
 * If there is no daily data to decide, keep the first copy and say so.
 */
export const d1DuplicateWeeks: Fix = {
  issue: "D1",
  title: "Remove duplicate weekly rows, keeping the one that matches the daily data",
  stage: "model",
  apply(ctx) {
    const groups = new Map<string, WeeklyRow[]>();
    for (const w of ctx.weekly) groups.set(weekKey(w), [...(groups.get(weekKey(w)) ?? []), w]);

    const drop = new Set<WeeklyRow>();
    for (const rows of groups.values()) {
      if (rows.length < 2) continue;
      const days = dailyForWeek(ctx.daily, rows[0]);
      const sums = days.length ? sumDaily(days) : null;
      const ranked = sums
        ? [...rows].sort((a, b) => fieldsMatchingDaily(b, sums) - fieldsMatchingDaily(a, sums))
        : rows;
      const keep = ranked[0];
      for (const r of rows) {
        if (r === keep) continue;
        drop.add(r);
        const differs = ADDITIVE.filter((k) => r[k] !== keep[k]);
        ctx.corrections.push({
          issue: "D1",
          brandId: r.brandId,
          weekKey: weekKey(r),
          where: r.source,
          field: "(whole row)",
          before: Object.fromEntries(differs.map((k) => [k, r[k]])),
          after: "removed",
          reason: sums
            ? `Duplicate of ${weekLabel(r)}. Kept ${keep.source}, which matches the daily tab ` +
              `(${differs.map((k) => `${k} ${keep[k]}`).join(", ")}).`
            : `Duplicate of ${weekLabel(r)}. No daily data to decide; kept the first copy (${keep.source}).`,
        });
      }
    }
    ctx.weekly = ctx.weekly.filter((w) => !drop.has(w));
  },
};
