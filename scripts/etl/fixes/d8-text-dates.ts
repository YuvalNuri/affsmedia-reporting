import { brandIdForSheet, type Fix } from "../clean";

const DATE_COLUMNS = new Set(["Start Date", "End Date", "Date", "Live since"]);
const US_DATE = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/;

/**
 * D8: dates typed as US-format text ("11/30/2026") instead of real dates.
 * We only accept the US reading when it is the sensible one: it must give a
 * valid date, and for weekly tabs the start date must be a Monday. Otherwise
 * the value stays unreadable and the checks report it.
 */
export const d8TextDates: Fix = {
  issue: "D8",
  title: "Read dates stored as US-format text (MM/DD/YYYY)",
  stage: "raw",
  apply(ctx) {
    for (const s of ctx.sheets) {
      for (const r of s.rows) {
        for (const [h, v] of Object.entries(r.cells)) {
          if (!DATE_COLUMNS.has(h) || typeof v !== "string") continue;
          const m = v.match(US_DATE);
          if (!m) continue;
          const [, mm, dd, yyyy] = m.map(Number);
          const ms = Date.UTC(yyyy, mm - 1, dd);
          const d = new Date(ms);
          if (d.getUTCMonth() !== mm - 1 || d.getUTCDate() !== dd) continue; // not a real date
          if (h === "Start Date" && d.getUTCDay() !== 1) continue; // weeks start on Monday
          const serial = ms / 86400000 + 25569; // back to an Excel serial, like the other tabs
          r.cells[h] = serial;
          ctx.corrections.push({
            issue: "D8",
            brandId: brandIdForSheet(ctx, s),
            where: `${s.sheet}!${r.addr[h]}`,
            field: h,
            before: v,
            after: d.toISOString().slice(0, 10),
            reason: "Date was stored as US-format text; the other tabs use real dates.",
          });
        }
      }
    }
  },
};
