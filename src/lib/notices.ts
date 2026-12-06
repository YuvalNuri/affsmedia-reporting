/**
 * Temporary notes shown to brands after a change in how numbers are presented.
 * Each one shows until its end date (real calendar date), then disappears.
 */
export const TOTALS_NOTE = {
  until: "2027-01-31", // last day the note is shown
  text:
    "New: the “since launch” totals are now calculated from the weekly numbers (for example, cost per new customer = total ad spend ÷ total new customers). " +
    "They can differ from the totals row in the spreadsheets you received before, which averaged the weekly figures instead.",
};

export const noteActive = (until: string, now: Date) => now.toISOString().slice(0, 10) <= until;
