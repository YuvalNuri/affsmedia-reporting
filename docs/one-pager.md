# Meta Ads reporting: what I found, what I did, what I'd build next

**Link:** https://affsmedia-reporting.vercel.app · **Code:** github.com/YuvalNuri/affsmedia-reporting (each step is a commit; tags v0 → v2)

## What I found in the data
The spreadsheets are hand-built, with no formulas, and the internal and brand tabs disagree. I listed 15 issues with cell-level evidence before fixing anything (`docs/data-issues.md`). The ones that matter most:
- **Brands were sent wrong numbers.**
  - Nordwell week 44 appears twice with different results, and the brand got the version that doesn't match the daily data.
  - Nordwell week 47 is missing Sunday 22 Nov, so spend was under-reported and **our fee was under-billed by $138.27**.
- **Totals can't be trusted.**
  - One TOTAL row double-counts a week.
  - TOTAL ratios are averages of weekly ratios instead of total ÷ total.
  - Two Lumera spend cells are text, so the sheet's totals skip them.
- **A tracking gap looks like zero sales.** In Lumera week 45, orders were recorded as 0 while Meta counted 137 purchases (the brand changed its checkout page).
- **Smaller issues:**
  - Peak's dates are text.
  - Week 49 only has 3 of 7 days.
  - Internal fields (our costs, profit, notes) sit next to brand data.
- **Business:**
  - **Peak & Pine** is spending on credit (balance −$4,477, top-up unanswered since 12 Nov). Its cost per new customer is $64 against a $40 target, and has been over target for weeks.
  - **Lumera** has about 3 days of budget left.
  - **Nordwell** is well under target, with room to grow, but its Video campaign costs about $85 per new customer against about $24 for UGC.

## What I did
- **A data pipeline.** It imports the file as-is, then applies each fix as a separate, logged step (73 changes, each with before → after). Checks re-run every rule: they fail 48 times before the fixes and 0 after. Ratios are always total ÷ total, and untracked weeks are shown as "not tracked", not 0.
- **Admin dashboard (the one-minute view):**
  - a status for each brand;
  - cost per customer against target, with an 8-week trend;
  - balance with days of budget left;
  - a "needs attention today" list with the next step and the internal note.
  - Brand pages add the full internal table, campaigns, and a plain-language log of data fixes.
- **Brand portal:**
  - **Only data from the brand's own sheet** (plus its campaign breakdown). Nothing from our internal columns or the internal Brands tab.
  - Corrected weeks carry an "Updated figures" note.
  - The true balance is shown to every brand, under the same rule for all.
  - **The admin can hide a section temporarily:** a reason is required, every hide is logged, it ends by itself after 7 days, and the hidden data never leaves the server.
- **Security:**
  - each account has its own password, stored only as a hash;
  - signed cookies; the brand comes from the login, never from the web address;
  - changing a password logs out the old sessions.
  - **111 tests** (61 of them security tests, also run against the live site: all pass), try every way to see another brand's data or internal fields: the web address, the request, edited cookies, and the page's hidden data. I also leaked data on purpose to prove the tests catch it.
- **Assumption:** the system goes live and replaces the Excel from now on, so there is no Excel upload.

## What I'd build next
1. **Data entry in the tool:** storage, adding a brand (password shown once), weekly and daily data entry, then correcting past weeks with a reason.
2. **Personal admin accounts** instead of one shared admin password, so the log shows who did what for certain.
3. **One activity-log page** for all brands. Hide history is already saved, and shown per brand.
4. **A dashboard for many brands:** a short view of urgent brands, a full view with filters and search.
5. **A shared login-attempt counter**, so the 5-tries limit counts across all copies of the site.
6. **Data straight from the Meta Ads API**, daily data for Peak & Pine, and email or Slack alerts for "Act today" items.
7. **Excel upload** with preview and undo, only if old spreadsheets ever need to come back.
