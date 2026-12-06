/** What a brand may receive, shared by the view and hide tests. */
/** Every key path in an object, e.g. "weeks[].cpaNew". */
export function keyPaths(o: unknown, prefix = ""): string[] {
  if (Array.isArray(o)) return o.length ? [...new Set(o.flatMap((x) => keyPaths(x, `${prefix}[]`)))] : [];
  if (o && typeof o === "object")
    return Object.entries(o).flatMap(([k, v]) => {
      const p = prefix ? `${prefix}.${k}` : k;
      return v && typeof v === "object" ? keyPaths(v, p) : [p];
    });
  return [];
}

// The complete list of what a brand may receive. Adding a field to the brand
// view means adding it here too, on purpose.
export const BRAND_ALLOWED = [
  "brand.name", // only the name: the rest of the Brands tab is internal
  "asOf.today", "asOf.dataThrough",
  "summary.balance", "summary.dailySpendPace", "summary.spendThisMonth", "summary.currentWeek", "summary.currentWeek.week", "summary.currentWeek.daysWithData", "summary.currentWeek.spend", "summary.lastFullWeek", "summary.cpaNewLastFullWeek",
  "summary.newCustomersLastFullWeek", "summary.cpaNewLast4Weeks",
  "totals.spend", "totals.managementFee", "totals.topUps", "totals.orders", "totals.newCustomers", "totals.revenue",
  "totals.cpa", "totals.cpaNew", "totals.aov", "totals.untrackedWeeks",
  ...["year", "week", "startDate", "endDate", "daysWithData", "partial", "topUp", "balance", "spend", "managementFee", "impressions",
    "linkClicks", "metaPurchases", "orders", "newCustomers", "revenue", "cpm", "ctr", "cpa", "cpaNew", "aov", "trackingGap", "restatedNote"].map((k) => `weeks[].${k}`),
  ...["campaign", "spend", "newCustomers", "orders", "revenue", "cpaNew", "ctr"].map((k) => `campaigns[].${k}`),
  "campaigns", // null when there is no daily data
  "campaignWindowDays",
  "totalsNote",
  "hidden[]", // names of hidden sections (only names, never their data)
  "totals", // null when the weekly section is hidden
];
